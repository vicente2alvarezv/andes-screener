import { cacheLife, io } from "next/cache";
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
import { mapearConLimite, obtenerFundamentales, obtenerSerie, obtenerUfCacheada } from "./series";

/** 2 años alcanzan para 1A (252 sesiones) más las 60 previas que usa la sorpresa. */
const RANGO = "2y" as const;

async function serieOError(
  simbolo: string,
  opciones: OpcionesSerie = {},
): Promise<SerieDiaria | null> {
  try {
    return await obtenerSerie(simbolo, RANGO, opciones);
  } catch (error) {
    console.error(`[mercado-chile] ${simbolo}:`, error instanceof Error ? error.message : error);
    return null;
  }
}

async function fundamentalesOVacio(): Promise<Map<string, Fundamentales>> {
  try {
    const lista = await obtenerFundamentales(UNIVERSO_CHILE.map((e) => e.simboloYahoo));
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

/** Cómo se mueve una acción hoy (1D), sea cual sea el periodo elegido. Lo usan las noticias. */
export type MovimientoHoy = Pick<
  FilaVariacion,
  "ticker" | "nombreCorto" | "variacion" | "aproximada" | "sorpresa"
>;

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
  hoy: MovimientoHoy[];
  sinDatos: number;
}

type MercadoCalculado = Omit<RespuestaMercado, "generadoEn">;

/**
 * Resultado ya calculado, en la caché que comparten todas las instancias (D29). Pasado
 * `revalidate`, la visita recibe al instante el último resultado y la actualización corre detrás.
 */
async function mercadoCacheado(periodo: Periodo, moneda: Moneda): Promise<MercadoCalculado> {
  "use cache: remote";
  const inicio = Date.now();
  const { datos, sinPrecio } = await calcularMercado(periodo, moneda);
  const abierta = datos.estadoMercado === "REGULAR";
  cacheLife({
    stale: 60,
    revalidate: abierta ? FUENTE_YAHOO.revalidarCada : FUENTE_YAHOO.refrescoConBolsaCerrada,
    expire: 24 * 3600,
  });
  console.info(`[mercado-chile] ${periodo} ${moneda} calculado en ${Date.now() - inicio} ms`);
  // Una caída de la fuente no se guarda: así no reemplaza al último resultado bueno.
  if (sinPrecio > datos.filas.length / 2) throw new Error("La fuente no entregó precios");
  return datos;
}

/** Todo lo que muestra /chile para un periodo y una moneda. */
export async function obtenerMercadoChile(
  periodo: Periodo,
  moneda: Moneda,
): Promise<RespuestaMercado> {
  let datos: MercadoCalculado;
  try {
    datos = await mercadoCacheado(periodo, moneda);
  } catch (error) {
    // Sin nada guardado y con la fuente caída: se muestra lo que haya, con su estado vacío honesto.
    console.error("[mercado-chile]", error instanceof Error ? error.message : error);
    ({ datos } = await calcularMercado(periodo, moneda));
  }
  // La hora de la visita no se guarda: con Cache Components hay que avisarlo antes de leerla.
  await io();
  return { ...datos, generadoEn: Date.now() };
}

async function calcularMercado(
  periodo: Periodo,
  moneda: Moneda,
): Promise<{ datos: MercadoCalculado; sinPrecio: number }> {
  await io();
  const hoy = fechaEnZona(Date.now() / 1000, "America/Santiago");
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
  const filasHoy =
    periodo === "1D" && moneda === "CLP"
      ? filas
      : UNIVERSO_CHILE.map((empresa, i) =>
          calcularFila(empresa, series[i] ?? null, "1D", {
            origen: "CLP",
            destino: "CLP",
            tipos: null,
          }),
        );

  const horas = filas.map((f) => f.horaPrecio).filter((h): h is string => h !== null);
  const estados = [...fundamentales.values()].map((f) => f.estadoMercado);
  const retraso = [...fundamentales.values()].find((f) => f.retrasoMinutos != null);

  const datos: MercadoCalculado = {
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
    indicadores: INDICADORES_CHILE.map((definicion, i) =>
      calcularIndicador(definicion, seriesIndicadores[i] ?? null, periodo),
    ),
    filas,
    hoy: filasHoy.map(({ ticker, nombreCorto, variacion, aproximada, sorpresa }) => ({
      ticker,
      nombreCorto,
      variacion,
      aproximada,
      sorpresa,
    })),
    sinDatos: filas.filter((f) => f.variacion === null).length,
  };
  return { datos, sinPrecio: series.filter((s) => s === null).length };
}
