import YahooFinance from "yahoo-finance2";
import { z } from "zod";
import { FUENTE_YAHOO } from "@/config/fuentes";
import type { Sesion } from "@/types/mercado";
import {
  completarConIntradia,
  fechaEnZona,
  repararSerieDiaria,
  resumirIntradiaPorDia,
  usarCierreIntradia,
} from "./reparacion";
import {
  ErrorFuente,
  type Fundamentales,
  type MarketDataProvider,
  type OpcionesSerie,
  type PrecioDelDia,
  type RangoHistorico,
  type SerieDiaria,
} from "./tipos";

/**
 * Yahoo Finance, endpoint `v8/finance/chart` (no oficial, sin API key). Toda respuesta se valida
 * con Zod antes de usarse.
 */
const valores = z.array(z.number().nullable());

export const EsquemaChartYahoo = z.object({
  chart: z.object({
    result: z
      .array(
        z.object({
          meta: z.object({
            symbol: z.string(),
            currency: z.string().nullish(),
            exchangeTimezoneName: z.string(),
            regularMarketPrice: z.number().nullish(),
            regularMarketTime: z.number().nullish(),
          }),
          timestamp: z.array(z.number()).nullish(),
          indicators: z.object({
            quote: z.array(
              z.object({
                open: valores.nullish(),
                high: valores.nullish(),
                low: valores.nullish(),
                close: valores.nullish(),
                volume: valores.nullish(),
              }),
            ),
            adjclose: z.array(z.object({ adjclose: valores })).nullish(),
          }),
        }),
      )
      .nullable(),
    error: z.object({ code: z.string(), description: z.string().nullish() }).nullish(),
  }),
});

export type RespuestaChartYahoo = z.infer<typeof EsquemaChartYahoo>;
type ResultadoChart = NonNullable<RespuestaChartYahoo["chart"]["result"]>[number];

function primerResultado(respuesta: RespuestaChartYahoo, simbolo: string): ResultadoChart {
  const resultado = respuesta.chart.result?.[0];
  if (!resultado) {
    const detalle = respuesta.chart.error?.description ?? "respuesta sin resultados";
    throw new ErrorFuente(FUENTE_YAHOO.nombre, simbolo, detalle);
  }
  return resultado;
}

/**
 * Convierte la respuesta diaria de Yahoo al formato interno. Descarta barras sin cierre, usa la
 * fecha de la sesión en la zona horaria de la bolsa y deja una sola barra por fecha (Yahoo a
 * veces repite la del día en curso).
 *
 * De noche, Yahoo deja unas horas la última barra sin cierre. Se completa con el último precio de la
 * bolsa si es de ese día: descartarla hacía que el 1D mostrara el movimiento de la rueda anterior.
 */
export function normalizarChartYahoo(respuesta: RespuestaChartYahoo, simbolo: string): SerieDiaria {
  const { meta, timestamp, indicators } = primerResultado(respuesta, simbolo);
  const cierres = indicators.quote[0]?.close ?? [];
  const volumenes = indicators.quote[0]?.volume ?? [];
  const ajustados = indicators.adjclose?.[0]?.adjclose;
  const aperturas = indicators.quote[0]?.open ?? [];
  const maximos = indicators.quote[0]?.high ?? [];
  const minimos = indicators.quote[0]?.low ?? [];

  const fechaUltimoPrecio =
    meta.regularMarketTime != null
      ? fechaEnZona(meta.regularMarketTime, meta.exchangeTimezoneName)
      : null;

  const porFecha = new Map<string, Sesion>();
  (timestamp ?? []).forEach((t, i, tiempos) => {
    const fecha = fechaEnZona(t, meta.exchangeTimezoneName);
    const esUltima = i === tiempos.length - 1 && fecha === fechaUltimoPrecio;
    const cierre = cierres[i] ?? (esUltima ? meta.regularMarketPrice : null);
    if (cierre == null || !Number.isFinite(cierre) || cierre <= 0) return;
    const positivo = (v: number | null | undefined) =>
      v != null && Number.isFinite(v) && v > 0 ? v : undefined;
    const [apertura, maximo, minimo] = [aperturas[i], maximos[i], minimos[i]].map(positivo);
    porFecha.set(fecha, {
      fecha,
      cierre,
      cierreAjustado: ajustados?.[i] ?? cierre,
      // Solo si la barra está completa y es coherente: si no, se dibuja solo el cierre.
      ...(apertura &&
      maximo &&
      minimo &&
      minimo <= Math.min(apertura, cierre) &&
      maximo >= Math.max(apertura, cierre)
        ? { apertura, maximo, minimo }
        : {}),
      volumen: volumenes[i] ?? 0,
    });
  });

  return {
    simbolo: meta.symbol,
    moneda: meta.currency ?? null,
    zonaHoraria: meta.exchangeTimezoneName,
    sesiones: [...porFecha.values()].sort((a, b) => a.fecha.localeCompare(b.fecha)),
    sesionesAproximadas: 0,
    ultimoPrecio: meta.regularMarketPrice ?? null,
    horaUltimoPrecio:
      meta.regularMarketTime != null ? new Date(meta.regularMarketTime * 1000).toISOString() : null,
    consultadoEn: new Date().toISOString(),
  };
}

/** Barras horarias de la respuesta, para reparar días congelados de la serie diaria. */
export function barrasIntradia(respuesta: RespuestaChartYahoo, simbolo: string) {
  const { meta, timestamp, indicators } = primerResultado(respuesta, simbolo);
  const cierres = indicators.quote[0]?.close ?? [];
  const volumenes = indicators.quote[0]?.volume ?? [];
  const barras = (timestamp ?? []).map((t, i) => ({
    t,
    cierre: cierres[i] ?? null,
    volumen: volumenes[i] ?? null,
  }));
  return resumirIntradiaPorDia(barras, meta.exchangeTimezoneName);
}

async function pedirChart(
  simbolo: string,
  parametros: Record<string, string>,
): Promise<RespuestaChartYahoo> {
  const url = new URL(
    `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(simbolo)}`,
  );
  for (const [clave, valor] of Object.entries(parametros)) url.searchParams.set(clave, valor);

  let respuesta: Response;
  try {
    respuesta = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" },
      signal: AbortSignal.timeout(FUENTE_YAHOO.tiempoMaximoMs),
    });
  } catch (error) {
    throw new ErrorFuente(FUENTE_YAHOO.nombre, simbolo, `sin respuesta (${String(error)})`);
  }
  if (!respuesta.ok)
    throw new ErrorFuente(FUENTE_YAHOO.nombre, simbolo, `HTTP ${respuesta.status}`);

  const validado = EsquemaChartYahoo.safeParse(await respuesta.json());
  if (!validado.success) throw new ErrorFuente(FUENTE_YAHOO.nombre, simbolo, "formato inesperado");
  return validado.data;
}

/** Campos de `v7/finance/quote` que usa la app. La librería maneja la cookie y el "crumb". */
const EsquemaCotizacionYahoo = z.object({
  symbol: z.string(),
  marketCap: z.number().nullish(),
  trailingPE: z.number().nullish(),
  /** Viene en porcentaje (4,6 = 4,6 %). `trailingAnnualDividendYield` es inconsistente (D5). */
  dividendYield: z.number().nullish(),
  fiftyTwoWeekLow: z.number().nullish(),
  fiftyTwoWeekHigh: z.number().nullish(),
  exchangeDataDelayedBy: z.number().nullish(),
  marketState: z.string().nullish(),
  regularMarketPrice: z.number().nullish(),
  regularMarketTime: z.coerce.date().nullish(),
  regularMarketPreviousClose: z.number().nullish(),
  preMarketPrice: z.number().nullish(),
  preMarketTime: z.coerce.date().nullish(),
  postMarketPrice: z.number().nullish(),
  postMarketTime: z.coerce.date().nullish(),
});

type CotizacionYahoo = z.infer<typeof EsquemaCotizacionYahoo>;

/** El precio fuera de horario más reciente, solo si es posterior al último de la bolsa. */
function precioFueraDeHorario(c: CotizacionYahoo): Fundamentales["fueraDeHorario"] {
  const cierre = c.regularMarketTime?.getTime() ?? Infinity;
  const opciones = [
    { precio: c.preMarketPrice, hora: c.preMarketTime, momento: "antes" as const },
    { precio: c.postMarketPrice, hora: c.postMarketTime, momento: "despues" as const },
  ]
    .filter((o) => o.precio != null && o.hora != null && o.hora.getTime() > cierre)
    .sort((a, b) => b.hora!.getTime() - a.hora!.getTime());
  const ultima = opciones[0];
  return ultima
    ? { precio: ultima.precio!, hora: ultima.hora!.toISOString(), momento: ultima.momento }
    : null;
}

/** Yahoo a veces responde el dólar con otro símbolo que el pedido. */
const SIMBOLO_EQUIVALENTE: Record<string, string> = { "USDCLP=X": "CLP=X" };

export function normalizarCotizacionYahoo(cotizacion: CotizacionYahoo): Fundamentales {
  return {
    simbolo: SIMBOLO_EQUIVALENTE[cotizacion.symbol] ?? cotizacion.symbol,
    capitalizacion: cotizacion.marketCap ?? null,
    pu: cotizacion.trailingPE ?? null,
    dividendYield: cotizacion.dividendYield != null ? cotizacion.dividendYield / 100 : null,
    minimo52: cotizacion.fiftyTwoWeekLow ?? null,
    maximo52: cotizacion.fiftyTwoWeekHigh ?? null,
    retrasoMinutos: cotizacion.exchangeDataDelayedBy ?? null,
    estadoMercado: cotizacion.marketState ?? null,
    precio: cotizacion.regularMarketPrice ?? null,
    horaPrecio: cotizacion.regularMarketTime?.toISOString() ?? null,
    cierreAnterior: cotizacion.regularMarketPreviousClose ?? null,
    fueraDeHorario: precioFueraDeHorario(cotizacion),
  };
}

const clienteYahoo = new YahooFinance({ suppressNotices: ["yahooSurvey"] });

export const proveedorYahoo: MarketDataProvider = {
  nombre: FUENTE_YAHOO.nombre,

  async obtenerSerieDiaria(
    simbolo: string,
    rango: RangoHistorico,
    opciones: OpcionesSerie = {},
  ): Promise<SerieDiaria> {
    const esMoneda = simbolo.endsWith("=X");
    const [diaria, horaria] = await Promise.all([
      pedirChart(simbolo, { range: rango, interval: "1d", events: "div,split" }),
      // Las barras horarias reparan la Bolsa de Santiago (D22) y dan el cierre de las monedas (D33):
      // si fallan, la serie diaria sigue sola.
      simbolo.endsWith(".SN") || esMoneda
        ? pedirChart(simbolo, { range: "1y", interval: "1h" }).catch(() => null)
        : null,
    ]);

    const serie = normalizarChartYahoo(diaria, simbolo);
    if (!horaria) return serie;
    const intradia = barrasIntradia(horaria, simbolo);

    if (esMoneda) return { ...serie, sesiones: usarCierreIntradia(serie.sesiones, intradia) };
    if (opciones.completarConIntradia) {
      const completa = completarConIntradia(serie.sesiones, intradia);
      return { ...serie, sesiones: completa.sesiones, sesionesAproximadas: completa.agregadas };
    }
    const reparada = repararSerieDiaria(serie.sesiones, intradia);
    return { ...serie, sesiones: reparada.sesiones, sesionesAproximadas: reparada.reparadas };
  },

  async obtenerPreciosDelDia(simbolo: string, conFueraDeHorario = false): Promise<PrecioDelDia[]> {
    const respuesta = await pedirChart(simbolo, {
      range: "1d",
      interval: "15m",
      includePrePost: String(conFueraDeHorario),
    });
    const { timestamp, indicators } = primerResultado(respuesta, simbolo);
    const cierres = indicators.quote[0]?.close ?? [];
    return (timestamp ?? []).flatMap((t, i) => {
      const precio = cierres[i];
      return precio == null ? [] : [{ hora: t * 1000, precio }];
    });
  },

  async obtenerFundamentales(simbolos: readonly string[]): Promise<Fundamentales[]> {
    let crudo: unknown;
    try {
      // Validamos nosotros con Zod: la validación interna de la librería se desactiva.
      crudo = await clienteYahoo.quote([...simbolos], {}, { validateResult: false });
    } catch (error) {
      throw new ErrorFuente(FUENTE_YAHOO.nombre, simbolos.join(","), String(error));
    }
    const validado = z.array(z.unknown()).safeParse(crudo);
    if (!validado.success) {
      throw new ErrorFuente(FUENTE_YAHOO.nombre, "quote", "formato inesperado");
    }
    // Una cotización con forma inesperada se descarta sola, sin botar las demás.
    return validado.data.flatMap((item) => {
      const cotizacion = EsquemaCotizacionYahoo.safeParse(item);
      return cotizacion.success ? [normalizarCotizacionYahoo(cotizacion.data)] : [];
    });
  },
};
