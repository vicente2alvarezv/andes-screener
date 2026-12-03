import { FUENTE_YAHOO, SIMBOLO_USD_CLP } from "@/config/fuentes";
import { INDICADORES_CHILE } from "@/config/indicadores";
import type { Periodo } from "@/config/periodos";
import { UNIVERSO_CHILE } from "@/config/universo-chile";
import type { TiposDeCambio } from "@/lib/calculos/monedas";
import type { Fundamentales, OpcionesSerie, SerieDiaria } from "@/lib/providers/tipos";
import type { Moneda } from "@/types/mercado";
import { calcularFila, type FilaVariacion } from "./filas";
import { calcularIndicador, type TarjetaIndicador } from "./indicadores";
import { mapearConLimite, obtenerFundamentalesCacheados, obtenerSerieCacheada } from "./series";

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

/** Tipos de cambio disponibles hoy. La UF aún no tiene fuente (mindicador caído, CMF sin key). */
function tiposDesde(usd: SerieDiaria | null, destino: Moneda): TiposDeCambio | null {
  if (destino !== "USD" || !usd) return null;
  return {
    clpPorUsd: usd.sesiones.map((s) => ({ fecha: s.fecha, valor: s.cierre })),
    clpPorUf: [],
  };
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
  indicadores: TarjetaIndicador[];
  filas: FilaVariacion[];
  sinDatos: number;
}

/** Todo lo que muestra /chile para un periodo y una moneda. */
export async function obtenerMercadoChile(
  periodo: Periodo,
  moneda: Moneda,
): Promise<RespuestaMercado> {
  const [series, seriesIndicadores, fundamentales] = await Promise.all([
    mapearConLimite(UNIVERSO_CHILE, FUENTE_YAHOO.concurrencia, (e) => serieOError(e.simboloYahoo)),
    Promise.all(
      INDICADORES_CHILE.map((i) =>
        i.simbolo
          ? serieOError(i.simbolo, { completarConIntradia: i.completarConIntradia })
          : Promise.resolve(null),
      ),
    ),
    fundamentalesOVacio(),
  ]);

  const usd = seriesIndicadores[INDICADORES_CHILE.findIndex((i) => i.simbolo === SIMBOLO_USD_CLP)];
  const tipos = tiposDesde(usd ?? null, moneda);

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
    indicadores: INDICADORES_CHILE.map((definicion, i) =>
      calcularIndicador(definicion, seriesIndicadores[i] ?? null, periodo),
    ),
    filas,
    sinDatos: filas.filter((f) => f.variacion === null).length,
  };
}
