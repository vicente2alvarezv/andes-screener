import { z } from "zod";
import { ErrorFuente } from "./tipos";

/**
 * Rentabilidad de los fondos mutuos según la Asociación de Fondos Mutuos (AAFM), con datos de
 * RiskAmerica. Es la API que usa su comparador público, sin clave ni documentación (verificado el
 * 2026-12-07). La persona decidió usarla sabiendo eso (D48): se cita la fuente, se pide una vez al
 * día y, si deja de responder, lo que depende de ella simplemente no se muestra.
 *
 * Se usa su reporte diario: una fila por serie de cada fondo, con el valor cuota y la rentabilidad
 * del día, del mes, de 3 y 6 meses y de 1, 3 y 5 años (en %, ya descontadas las comisiones).
 */
export const FUENTE_AAFM = {
  nombre: "AAFM",
  /** Comparador público, para citar la fuente. */
  url: "https://fondosmutuos.aafm.cl/comparador",
  api: "https://api.dashboardffmm.abaqus.cl/api",
  tiempoMaximoMs: 20_000,
  /** El reporte no entrega más de 100 filas por página. */
  filasPorPagina: 100,
  pedidosALaVez: 6,
} as const;

export const PERIODOS_RENTABILIDAD = [
  "mes",
  "tresMeses",
  "seisMeses",
  "año",
  "unAño",
  "tresAños",
  "cincoAños",
] as const;
export type PeriodoRentabilidad = (typeof PERIODOS_RENTABILIDAD)[number];

const numero = z.number().finite().nullable().optional();

const EsquemaSerie = z.object({
  run: z.number().int().positive(),
  moneda_fondo: z.string(),
  serie: z.string().trim().min(1),
  share_class_id: z.string().uuid(),
  series_start_date: z.string().nullable().optional(),
  series_end_date: z.string().nullable().optional(),
  serie_type: z.string().nullable().optional(),
  /** Tipo de fondo según la AAFM ("Accionario nacional", "Deuda < 90 días"…). */
  tipo_fondo: z.string().nullable().optional(),
  monto_minimo: z.coerce.number().nullable().optional(),
  fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  valor_cuota: z.number().positive().finite().nullable().optional(),
  /** Factor de reparto de dividendos del día (1 si no hubo). */
  factor_reparto: z.number().positive().finite().nullable().optional(),
  rentabilidad_mtd: numero,
  rentabilidad_3m: numero,
  rentabilidad_6m: numero,
  rentabilidad_ytd: numero,
  rentabilidad_1y: numero,
  rentabilidad_3y: numero,
  rentabilidad_5y: numero,
});
export type SerieAafm = z.infer<typeof EsquemaSerie>;

const CAMPO: Record<PeriodoRentabilidad, keyof SerieAafm> = {
  mes: "rentabilidad_mtd",
  tresMeses: "rentabilidad_3m",
  seisMeses: "rentabilidad_6m",
  año: "rentabilidad_ytd",
  unAño: "rentabilidad_1y",
  tresAños: "rentabilidad_3y",
  cincoAños: "rentabilidad_5y",
};

const EsquemaPagina = z.object({
  count: z.number().int().nonnegative(),
  results: z.array(z.unknown()),
});

/** Proporción de filas ilegibles desde la que la respuesta se considera rota. */
const MAX_FILAS_MALAS = 0.02;

/** Lee una página del reporte diario. Pura. */
export function leerPagina(json: unknown): { total: number; series: SerieAafm[] } {
  const pagina = EsquemaPagina.safeParse(json);
  if (!pagina.success) {
    throw new ErrorFuente(FUENTE_AAFM.nombre, "reporte", pagina.error.issues[0]?.message ?? "");
  }
  const series: SerieAafm[] = [];
  for (const fila of pagina.data.results) {
    const leida = EsquemaSerie.safeParse(fila);
    if (leida.success) series.push(leida.data);
  }
  const malas = pagina.data.results.length - series.length;
  if (malas > pagina.data.results.length * MAX_FILAS_MALAS) {
    throw new ErrorFuente(FUENTE_AAFM.nombre, "reporte", `${malas} filas no se pudieron leer`);
  }
  return { total: pagina.data.count, series };
}

export interface RentabilidadFondo {
  run: string;
  /** Serie que representa al fondo (la de un inversionista común). */
  serie: string;
  /** Id de esa serie en la AAFM, para pedir su historia. */
  idSerie: string;
  moneda: string;
  /** Tipo de fondo según la AAFM. */
  tipo: string | null;
  rentabilidad: Record<PeriodoRentabilidad, number | null>;
}

/** Monto mínimo hasta el que una serie se considera para cualquier persona. */
const MINIMO_COMUN: Record<string, number> = { CLP: 5_000_000, USD: 5_000 };

/** Series que no compra una persona común: ahorro previsional, institucionales y de la propia AGF. */
const NO_COMUN = /APV|INST|PROPIO/i;

/**
 * La serie que representa al fondo: vigente, no APV, institucional ni "fondo propio", y sin monto
 * mínimo alto. Se prefiere la "A" (la de entrada en casi todas las administradoras); si no hay, la
 * más antigua. Las series APV o institucionales cobran menos y rentan más: mezclarlas haría ganar
 * a fondos que una persona común no puede comprar.
 */
export function elegirSerie(series: readonly SerieAafm[]): SerieAafm | null {
  const comunes = series.filter(
    (s) =>
      !s.series_end_date &&
      !NO_COMUN.test(s.serie_type ?? "") &&
      !NO_COMUN.test(s.serie) &&
      (s.monto_minimo ?? 0) <= (MINIMO_COMUN[s.moneda_fondo] ?? MINIMO_COMUN.CLP!) &&
      PERIODOS_RENTABILIDAD.some((p) => s[CAMPO[p]] != null),
  );
  return (
    comunes.find((s) => s.serie.toUpperCase() === "A") ??
    [...comunes].sort((a, b) =>
      (a.series_start_date ?? "9999").localeCompare(b.series_start_date ?? "9999"),
    )[0] ??
    null
  );
}

const redondear = (v: number) => Number(v.toFixed(2)) + 0; // + 0 deja "-0" en 0

/** La rentabilidad de cada fondo según su serie de referencia, a partir del reporte de un día. */
export function rentabilidadesDelDia(series: readonly SerieAafm[]): RentabilidadFondo[] {
  const porFondo = new Map<number, SerieAafm[]>();
  for (const s of series) porFondo.set(s.run, [...(porFondo.get(s.run) ?? []), s]);
  const fondos: RentabilidadFondo[] = [];
  for (const [run, delFondo] of porFondo) {
    const serie = elegirSerie(delFondo);
    if (!serie) continue;
    fondos.push({
      run: String(run),
      serie: serie.serie,
      idSerie: serie.share_class_id,
      moneda: serie.moneda_fondo,
      tipo: serie.tipo_fondo?.trim() || null,
      rentabilidad: Object.fromEntries(
        PERIODOS_RENTABILIDAD.map((p) => {
          const valor = serie[CAMPO[p]] as number | null | undefined;
          return [p, valor == null ? null : redondear(valor)];
        }),
      ) as Record<PeriodoRentabilidad, number | null>,
    });
  }
  return fondos;
}

/** Un día de una serie: su valor cuota y el factor de reparto de dividendos (1 si no hubo). */
export interface DiaSerie {
  fecha: string;
  valorCuota: number;
  factorReparto: number;
}

/**
 * Los días de una serie, del más antiguo al más reciente. No se usa la rentabilidad diaria del
 * reporte: en los fondos que reparten dividendos cuenta el reparto dos veces (en el ETF del IPSA,
 * +8,6 % en un año contra el +4,8 % oficial). Valor cuota y factor de reparto sí reproducen las
 * cifras oficiales (D49).
 */
export function diasDeSerie(series: readonly SerieAafm[]): DiaSerie[] {
  const porFecha = new Map<string, DiaSerie>();
  for (const s of series) {
    if (s.valor_cuota == null) continue;
    porFecha.set(s.fecha, {
      fecha: s.fecha,
      valorCuota: s.valor_cuota,
      factorReparto: s.factor_reparto ?? 1,
    });
  }
  return [...porFecha.values()].sort((a, b) => a.fecha.localeCompare(b.fecha));
}

/** La API responde a veces un 502 aislado: un reintento breve lo resuelve sin cargarla. */
const REINTENTOS = 2;
const PAUSA_REINTENTO_MS = 800;

async function pedirJson(ruta: string, dato: string): Promise<unknown> {
  for (let intento = 0; ; intento++) {
    try {
      return await pedirJsonUnaVez(ruta, dato);
    } catch (error) {
      const pasajero =
        error instanceof ErrorFuente && /HTTP 5\d\d|sin respuesta/.test(error.message);
      if (!pasajero || intento >= REINTENTOS) throw error;
      await new Promise((r) => setTimeout(r, PAUSA_REINTENTO_MS * (intento + 1)));
    }
  }
}

async function pedirJsonUnaVez(ruta: string, dato: string): Promise<unknown> {
  let respuesta: Response;
  try {
    respuesta = await fetch(`${FUENTE_AAFM.api}${ruta}`, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)",
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(FUENTE_AAFM.tiempoMaximoMs),
      cache: "no-store",
    });
  } catch (error) {
    throw new ErrorFuente(FUENTE_AAFM.nombre, dato, `sin respuesta (${String(error)})`);
  }
  if (!respuesta.ok) throw new ErrorFuente(FUENTE_AAFM.nombre, dato, `HTTP ${respuesta.status}`);
  return respuesta.json();
}

/** Baja todas las páginas del reporte con esos filtros: la primera dice cuántas son. */
async function reporteCompleto(filtros: Record<string, string>, dato: string) {
  const ruta = (pagina: number) =>
    `/daily-data-report/?${new URLSearchParams({
      ...filtros,
      page: String(pagina),
      page_size: String(FUENTE_AAFM.filasPorPagina),
    })}`;
  const primera = leerPagina(await pedirJson(ruta(1), dato));
  const paginas = Math.ceil(primera.total / FUENTE_AAFM.filasPorPagina);
  // Tope de cordura: un día trae ~2.900 series (29 páginas).
  if (paginas > 80) throw new ErrorFuente(FUENTE_AAFM.nombre, dato, `${paginas} páginas`);
  const series = [...primera.series];
  const resto = Array.from({ length: Math.max(0, paginas - 1) }, (_, i) => i + 2);
  for (let i = 0; i < resto.length; i += FUENTE_AAFM.pedidosALaVez) {
    const lote = await Promise.all(
      resto
        .slice(i, i + FUENTE_AAFM.pedidosALaVez)
        .map(async (p) => leerPagina(await pedirJson(ruta(p), `${dato}, página ${p}`)).series),
    );
    series.push(...lote.flat());
  }
  return series;
}

/** Todas las series de todos los fondos en un día ("2026-12-06"). */
export function descargarReporteDiario(fecha: string): Promise<SerieAafm[]> {
  return reporteCompleto({ date: fecha }, `reporte del ${fecha}`);
}

/** Cada día de una serie entre dos fechas (incluidas). */
export async function descargarDiasDeSerie(
  idSerie: string,
  desde: string,
  hasta: string,
): Promise<DiaSerie[]> {
  return diasDeSerie(
    await reporteCompleto(
      { share_class_id: idSerie, start_date: desde, end_date: hasta },
      `serie ${idSerie}`,
    ),
  );
}

/** El día anterior a una fecha ("2026-12-01" → "2026-11-30"). */
export function diaAnterior(fecha: string): string {
  const [año, mes, dia] = fecha.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(año, mes - 1, dia - 1)).toISOString().slice(0, 10);
}

/**
 * Desde `fecha` hacia atrás, el primer día con al menos `minimo` fondos. La AAFM a veces publica el
 * último día a medias (el 7 dic 2026 traía 7 fondos de ~430) y los fines de semana vienen vacíos:
 * en vez de fallar, se usa el último día completo. `null` si ninguno de los `dias` lo está.
 */
export async function ultimoDiaCompleto<T>(
  fecha: string,
  descargar: (fecha: string) => Promise<readonly T[]>,
  minimo: number,
  dias = 7,
): Promise<{ fecha: string; fondos: readonly T[] } | null> {
  let dia = fecha;
  for (let i = 0; i < dias; i++) {
    const fondos = await descargar(dia);
    if (fondos.length >= minimo) return { fecha: dia, fondos };
    if (i === 0 || fondos.length > 0) {
      console.warn(`[aafm] el ${dia} trae solo ${fondos.length} fondos: se prueba el día anterior`);
    }
    dia = diaAnterior(dia);
  }
  return null;
}

/** Último día con datos diarios en el comparador ("2026-12-06"). */
export async function descargarUltimaFecha(): Promise<string | null> {
  const leido = z
    .object({
      last_date: z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/)
        .nullable(),
    })
    .safeParse(await pedirJson("/daily-data-last-date/", "última fecha"));
  return leido.success ? leido.data.last_date : null;
}
