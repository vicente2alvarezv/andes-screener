import { io } from "next/cache";
import { FUENTE_YAHOO, SIMBOLO_USD_CLP } from "@/config/fuentes";
import { INDICADORES_CHILE, type Indicador } from "@/config/indicadores";
import type { Periodo } from "@/config/periodos";
import { UNIVERSO_CHILE } from "@/config/universo-chile";
import type { TiposDeCambio } from "@/lib/calculos/monedas";
import { fechaEnZona } from "@/lib/providers/reparacion";
import { ufHasta } from "@/lib/providers/sii";
import type { Fundamentales, OpcionesSerie, SerieDiaria } from "@/lib/providers/tipos";
import type { Moneda } from "@/types/mercado";
import { calcularFila, type FilaVariacion } from "./filas";
import { calcularIndicador, type TarjetaIndicador } from "./indicadores";
import {
  mapearConLimite,
  obtenerFundamentalesCacheados,
  obtenerSerieCacheada,
  obtenerUfCacheada,
} from "./series";

/** 2 años alcanzan para 1A (252 sesiones) más las 60 previas que usa la sorpresa. */
const RANGO = "2y" as const;

async function serieOError(
  simbolo: string,
  opciones: OpcionesSerie = {},
): Promise<SerieDiaria | null> {
  try {
    return await obtenerSerieCacheada(simbolo, RANGO, opciones);
  } catch (error) {
    console.error(`[mercado-chile] ${simbolo}:`, error instanceof Error ? error.message : error);
    return null;
  }
}

async function fundamentalesOVacio(): Promise<Map<string, Fundamentales>> {
  try {
    const lista = await obtenerFundamentalesCacheados(UNIVERSO_CHILE.map((e) => e.simboloYahoo));
    return new Map(lista.map((f) => [f.simbolo, f]));
  } catch (error) {
    console.error("[mercado-chile] fundamentales:", error instanceof Error ? error.message : error);
    return new Map();
  }
}

async function ufOError(hoy: string): Promise<SerieDiaria | null> {
  try {
    return ufHasta(await obtenerUfCacheada(Number(hoy.slice(0, 4))), hoy);
  } catch (error) {
    console.error("[mercado-chile] UF:", error instanceof Error ? error.message : error);
    return null;
  }
}

function serieIndicador(i: Indicador, uf: Promise<SerieDiaria | null>) {
  if (i.fuente === "sii") return uf;
  if (i.fuente === "yahoo" && i.simbolo) {
    return serieOError(i.simbolo, { completarConIntradia: i.completarConIntradia });
  }
  return Promise.resolve(null);
}

/** Tipos de cambio para el lente de moneda (idea 3): dólar de mercado y UF del SII. */
function tiposDesde(
  usd: SerieDiaria | null,
  uf: SerieDiaria | null,
  destino: Moneda,
): TiposDeCambio | null {
  if (destino === "CLP") return null;
  const puntos = (s: SerieDiaria | null) =>
    s?.sesiones.map((x) => ({ fecha: x.fecha, valor: x.cierre })) ?? [];
  return { clpPorUsd: puntos(usd), clpPorUf: puntos(uf) };
}

export interface RespuestaMercado {
  mercado: "chile";
  periodo: Periodo;
  moneda: Moneda;
  fuente: { nombre: string; oficial: boolean; retrasoMinutos: number };
  /** Estado informado por la fuente (REGULAR, CLOSED…); `null` si no se pudo obtener. */
  estadoMercado: string | null;
  /** Hora (ISO) de la cotización más reciente del universo. */
  actualizadoEn: string | null;
  /** Hora (ISO) en que se consultó a la fuente el dato más antiguo de la página. */
  consultadoEn: string | null;
  /** Instante (ms) en que se armó esta respuesta; sirve para decir "hoy" o "ayer". */
  generadoEn: number;
  indicadores: TarjetaIndicador[];
  filas: FilaVariacion[];
  sinDatos: number;
}

/** Todo lo que muestra /chile para un periodo y una moneda. */
export async function obtenerMercadoChile(
  periodo: Periodo,
  moneda: Moneda,
  instante?: Date,
): Promise<RespuestaMercado> {
  // La hora de la respuesta es por visita: con Cache Components hay que avisarlo antes de leerla.
  await io();
  const ahora = instante ?? new Date();
  const hoy = fechaEnZona(ahora.getTime() / 1000, "America/Santiago");
  const promesaUf = ufOError(hoy);
  const [series, seriesIndicadores, fundamentales, uf] = await Promise.all([
    mapearConLimite(UNIVERSO_CHILE, FUENTE_YAHOO.concurrencia, (e) => serieOError(e.simboloYahoo)),
    Promise.all(INDICADORES_CHILE.map((i) => serieIndicador(i, promesaUf))),
    fundamentalesOVacio(),
    promesaUf,
  ]);

  const usd = seriesIndicadores[INDICADORES_CHILE.findIndex((i) => i.simbolo === SIMBOLO_USD_CLP)];
  const tipos = tiposDesde(usd ?? null, uf, moneda);
  // La UF cambia una vez al día: no cuenta para "actualizado a las…".
  const consultas = [...series, ...seriesIndicadores]
    .filter((s): s is SerieDiaria => s !== null && s !== uf)
    .map((s) => s.consultadoEn)
    .sort();

  const filas = UNIVERSO_CHILE.map((empresa, i) =>
    calcularFila(
      empresa,
      series[i] ?? null,
      periodo,
      { origen: "CLP", destino: moneda, tipos },
      fundamentales.get(empresa.simboloYahoo) ?? null,
    ),
  );

  const horas = filas.map((f) => f.horaPrecio).filter((h): h is string => h !== null);
  const estados = [...fundamentales.values()].map((f) => f.estadoMercado);
  const retraso = [...fundamentales.values()].find((f) => f.retrasoMinutos != null);

  return {
    mercado: "chile",
    periodo,
    moneda,
    fuente: {
      nombre: FUENTE_YAHOO.nombre,
      oficial: FUENTE_YAHOO.oficial,
      retrasoMinutos: retraso?.retrasoMinutos ?? FUENTE_YAHOO.retrasoMinutos.chile,
    },
    estadoMercado: estados.find((e) => e != null) ?? null,
    actualizadoEn: horas.length ? horas.sort().at(-1)! : null,
    consultadoEn: consultas[0] ?? null,
    generadoEn: ahora.getTime(),
    indicadores: INDICADORES_CHILE.map((definicion, i) =>
      calcularIndicador(definicion, seriesIndicadores[i] ?? null, periodo),
    ),
    filas,
    sinDatos: filas.filter((f) => f.variacion === null).length,
  };
}
