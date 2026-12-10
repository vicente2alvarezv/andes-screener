import { cacheLife, io } from "next/cache";
import { DEFINICIONES, segundosRefresco } from "@/config/definiciones";
import { FUENTE_YAHOO, SIMBOLO_USD_CLP } from "@/config/fuentes";
import type { Indicador } from "@/config/indicadores";
import type { MercadoId } from "@/config/mercados";
import type { Periodo } from "@/config/periodos";
import type { TiposDeCambio } from "@/lib/calculos/monedas";
import { fechaEnZona } from "@/lib/providers/reparacion";
import { ufHasta } from "@/lib/providers/sii";
import type { Fundamentales, OpcionesSerie, SerieDiaria } from "@/lib/providers/tipos";
import type { Moneda } from "@/types/mercado";
import { calcularFila, type FilaVariacion } from "./filas";
import { calcularIndicador, type TarjetaIndicador } from "./indicadores";
import { calcularPlato, type DatosPlato } from "./relieve";
import {
  aplicarPreciosFrescos,
  SEGUNDOS_CERRADA,
  SEGUNDOS_FRESCO,
  type PrecioFresco,
} from "./frescos";
import {
  mapearConLimite,
  obtenerFundamentales,
  obtenerFundamentalesSinMemoria,
  obtenerSerie,
  obtenerUfCacheada,
} from "./series";

/** 2 años alcanzan para 1A (252 sesiones) más las 60 previas que usa la sorpresa. */
const RANGO = "2y" as const;

async function serieOError(
  simbolo: string,
  opciones: OpcionesSerie = {},
): Promise<SerieDiaria | null> {
  try {
    return await obtenerSerie(simbolo, RANGO, opciones);
  } catch (error) {
    console.error(`[mercado] ${simbolo}:`, error instanceof Error ? error.message : error);
    return null;
  }
}

async function fundamentalesOVacio(
  simbolos: readonly string[],
): Promise<Map<string, Fundamentales>> {
  try {
    const lista = await obtenerFundamentales(simbolos);
    return new Map(lista.map((f) => [f.simbolo, f]));
  } catch (error) {
    console.error("[mercado] fundamentales:", error instanceof Error ? error.message : error);
    return new Map();
  }
}

async function ufOError(hoy: string): Promise<SerieDiaria | null> {
  try {
    return ufHasta(await obtenerUfCacheada(Number(hoy.slice(0, 4))), hoy);
  } catch (error) {
    console.error("[mercado] UF:", error instanceof Error ? error.message : error);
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
function tiposDesde(usd: SerieDiaria | null, uf: SerieDiaria | null): TiposDeCambio {
  const puntos = (s: SerieDiaria | null) =>
    s?.sesiones.map((x) => ({ fecha: x.fecha, valor: x.cierre })) ?? [];
  return { clpPorUsd: puntos(usd), clpPorUf: puntos(uf) };
}

/** Cómo se mueve una acción hoy (1D), sea cual sea el periodo elegido. Lo usan las noticias. */
export type MovimientoHoy = Pick<
  FilaVariacion,
  "ticker" | "simbolo" | "nombreCorto" | "variacion" | "aproximada" | "sorpresa"
>;

export interface RespuestaMercado {
  mercado: MercadoId;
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
  /** Lo que dibuja el mapa de calor en relieve, con todos los periodos. */
  plato: DatosPlato;
  sinDatos: number;
}

type MercadoCalculado = Omit<RespuestaMercado, "generadoEn">;

/**
 * Resultado ya calculado, en la caché que comparten todas las instancias (D29). Pasado
 * `revalidate`, la visita recibe al instante el último resultado y la actualización corre detrás.
 */
async function mercadoCacheado(
  mercado: MercadoId,
  periodo: Periodo,
  moneda: Moneda,
): Promise<MercadoCalculado> {
  "use cache: remote";
  const inicio = Date.now();
  const { datos, sinPrecio } = await calcularMercado(mercado, periodo, moneda);
  cacheLife({
    stale: 60,
    revalidate: segundosRefresco(mercado, datos.estadoMercado),
    expire: 24 * 3600,
  });
  console.info(`[mercado] ${mercado} ${periodo} ${moneda} calculado en ${Date.now() - inicio} ms`);
  // Una caída de la fuente no se guarda: así no reemplaza al último resultado bueno.
  if (sinPrecio > datos.filas.length / 2) throw new Error("La fuente no entregó precios");
  return datos;
}

/** Todo lo que muestra la página de un mercado para un periodo y una moneda. */
export async function obtenerMercado(
  mercado: MercadoId,
  periodo: Periodo,
  moneda: Moneda,
): Promise<RespuestaMercado> {
  let datos: MercadoCalculado;
  try {
    datos = await mercadoCacheado(mercado, periodo, moneda);
  } catch (error) {
    // Sin nada guardado y con la fuente caída: se muestra lo que haya, con su estado vacío honesto.
    console.error("[mercado]", error instanceof Error ? error.message : error);
    ({ datos } = await calcularMercado(mercado, periodo, moneda));
  }
  // La hora de la visita no se guarda: con Cache Components hay que avisarlo antes de leerla.
  await io();
  return { ...datos, generadoEn: Date.now() };
}

/**
 * Últimos precios de todo el universo en una sola petición, con su propia caché corta (D55). Si
 * Yahoo falla (un 429, por ejemplo), el error no se guarda y queda el último resultado bueno.
 */
export async function preciosFrescosCacheados(mercado: MercadoId): Promise<PrecioFresco[]> {
  "use cache: remote";
  const simbolos = DEFINICIONES[mercado].universo.map((e) => e.simboloYahoo);
  const lista = await obtenerFundamentalesSinMemoria(simbolos);
  const precios = lista
    .filter((f) => f.precio !== null)
    .map(({ simbolo, precio, horaPrecio, estadoMercado }) => ({
      simbolo,
      precio,
      horaPrecio,
      estadoMercado,
    }));
  if (precios.length < simbolos.length / 2) throw new Error("La fuente no entregó precios frescos");
  // Con la bolsa cerrada los precios no cambian: no hay para qué preguntar seguido.
  const abierta = precios.some((p) => p.estadoMercado === "REGULAR");
  cacheLife({
    stale: 30,
    revalidate: abierta ? SEGUNDOS_FRESCO[mercado] : SEGUNDOS_CERRADA,
    expire: 3600,
  });
  return precios;
}

/**
 * Lo mismo que `obtenerMercado`, con los últimos precios encima mientras la bolsa está abierta
 * (`/api/cotizaciones?fresco=1`, para el panel en vivo de Cumbre). Con la bolsa cerrada, o si la
 * fuente no responde, entrega el resultado normal: nunca un error por esto.
 */
export async function obtenerMercadoFresco(
  mercado: MercadoId,
  periodo: Periodo,
  moneda: Moneda,
): Promise<RespuestaMercado> {
  const datos = await obtenerMercado(mercado, periodo, moneda);
  if (datos.estadoMercado !== "REGULAR") return datos;
  try {
    const frescos = await preciosFrescosCacheados(mercado);
    const estado = frescos.find((f) => f.estadoMercado != null)?.estadoMercado ?? null;
    return {
      ...aplicarPreciosFrescos(datos, frescos, DEFINICIONES[mercado].moneda),
      estadoMercado: estado ?? datos.estadoMercado,
    };
  } catch (error) {
    console.error("[mercado] precios frescos:", error instanceof Error ? error.message : error);
    return datos;
  }
}

async function calcularMercado(
  mercado: MercadoId,
  periodo: Periodo,
  moneda: Moneda,
): Promise<{ datos: MercadoCalculado; sinPrecio: number }> {
  await io();
  const { universo, indicadores, moneda: nativa, concurrencia } = DEFINICIONES[mercado];
  const hoy = fechaEnZona(Date.now() / 1000, "America/Santiago");
  const promesaUf = mercado === "chile" || moneda === "UF" ? ufOError(hoy) : Promise.resolve(null);
  const [series, seriesIndicadores, fundamentales, uf] = await Promise.all([
    mapearConLimite(universo, concurrencia, (e) => serieOError(e.simboloYahoo)),
    Promise.all(indicadores.map((i) => serieIndicador(i, promesaUf))),
    fundamentalesOVacio([
      ...universo.map((e) => e.simboloYahoo),
      ...indicadores.flatMap((i) => i.simbolo ?? []),
    ]),
    promesaUf,
  ]);

  const usd = seriesIndicadores[indicadores.findIndex((i) => i.simbolo === SIMBOLO_USD_CLP)];
  const tipos = tiposDesde(usd ?? null, uf);
  // La UF cambia una vez al día: no cuenta para "actualizado a las…".
  const consultas = [...series, ...seriesIndicadores]
    .filter((s): s is SerieDiaria => s !== null && s !== uf)
    .map((s) => s.consultadoEn)
    .sort();

  const filas = universo.map((empresa, i) =>
    calcularFila(
      empresa,
      series[i] ?? null,
      periodo,
      { origen: nativa, destino: moneda, tipos },
      fundamentales.get(empresa.simboloYahoo) ?? null,
    ),
  );
  const filasHoy =
    periodo === "1D" && moneda === nativa
      ? filas
      : universo.map((empresa, i) =>
          calcularFila(empresa, series[i] ?? null, "1D", {
            origen: nativa,
            destino: nativa,
            tipos: null,
          }),
        );

  const horas = filas.map((f) => f.horaPrecio).filter((h): h is string => h !== null);
  // Solo las acciones: los futuros y monedas tienen otro horario.
  const deAcciones = universo.flatMap((e) => fundamentales.get(e.simboloYahoo) ?? []);
  const estados = deAcciones.map((f) => f.estadoMercado);

  const datos: MercadoCalculado = {
    mercado,
    periodo,
    moneda,
    fuente: {
      nombre: FUENTE_YAHOO.nombre,
      oficial: FUENTE_YAHOO.oficial,
      // El medido, no el que declara Yahoo: para EE.UU. declara 15–20 min con precios al segundo (D56).
      retrasoMinutos: FUENTE_YAHOO.retrasoMinutos[mercado],
    },
    estadoMercado: estados.find((e) => e != null) ?? null,
    actualizadoEn: horas.length ? horas.sort().at(-1)! : null,
    consultadoEn: consultas[0] ?? null,
    indicadores: indicadores.map((definicion, i) =>
      calcularIndicador(
        definicion,
        seriesIndicadores[i] ?? null,
        periodo,
        fundamentales.get(definicion.simbolo ?? "")?.cierreAnterior ?? null,
      ),
    ),
    filas,
    hoy: filasHoy.map(({ ticker, simbolo, nombreCorto, variacion, aproximada, sorpresa }) => ({
      ticker,
      simbolo,
      nombreCorto,
      variacion,
      aproximada,
      sorpresa,
    })),
    // El mapa en relieve es solo de acciones: un ETF no tiene tamaño de empresa (D57).
    plato: calcularPlato(
      universo.filter((e) => e.tipo !== "etf"),
      series.filter((_, i) => universo[i]!.tipo !== "etf"),
      fundamentales,
      // El primer indicador de cada mercado es su índice.
      indicadores[0] ? { definicion: indicadores[0], serie: seriesIndicadores[0] ?? null } : null,
    ),
    sinDatos: filas.filter((f) => f.variacion === null).length,
  };
  return { datos, sinPrecio: series.filter((s) => s === null).length };
}
