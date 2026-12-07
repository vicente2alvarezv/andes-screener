import { z } from "zod";
import { ErrorFuente } from "./tipos";

/**
 * Rentabilidad de los fondos mutuos según el comparador de la Asociación de Fondos Mutuos (AAFM),
 * que usa datos de RiskAmerica. No es una API pública documentada: es la que usa su comparador
 * web, sin clave (verificado el 2026-12-07). La persona decidió usarla sabiendo eso (D48): se
 * cita la fuente, se pide una vez al día y, si deja de responder, el ranking simplemente no se
 * muestra.
 */
export const FUENTE_AAFM = {
  nombre: "AAFM",
  /** Comparador público, para citar la fuente. */
  url: "https://fondosmutuos.aafm.cl/comparador",
  api: "https://api.dashboardffmm.abaqus.cl/api",
  tiempoMaximoMs: 15_000,
} as const;

/** Rentabilidades que publica cada serie, en % (5,6 = 5,6 %). */
export const PERIODOS_RENTABILIDAD = ["mes", "tresMeses", "seisMeses", "año", "unAño"] as const;
export type PeriodoRentabilidad = (typeof PERIODOS_RENTABILIDAD)[number];

const CLAVE_AAFM: Record<PeriodoRentabilidad, string> = {
  mes: "mtd",
  tresMeses: "3m",
  seisMeses: "6m",
  año: "ytd",
  unAño: "1y",
};

const EsquemaListado = z.object({
  funds: z.array(
    z.object({
      id: z.string().uuid(),
      run: z.number().int().positive(),
      currency: z.string(),
      is_active: z.boolean(),
      is_deleted: z.boolean(),
    }),
  ),
});

export interface FondoAafm {
  id: string;
  run: string;
  moneda: string;
}

/** Fondos activos del comparador, con su RUN de la CMF (el mismo que usa Andes). */
export function leerListadoAafm(json: unknown): FondoAafm[] {
  const leido = EsquemaListado.safeParse(json);
  if (!leido.success) {
    throw new ErrorFuente(FUENTE_AAFM.nombre, "listado", leido.error.issues[0]?.message ?? "");
  }
  return leido.data.funds
    .filter((f) => f.is_active && !f.is_deleted)
    .map((f) => ({ id: f.id, run: String(f.run), moneda: f.currency }));
}

const numeroONulo = z.number().finite().nullable().optional();

const EsquemaRetornos = z.object({
  fund: z.object({ run: z.number().int().positive(), currency: z.string() }),
  share_classes: z.array(
    z.object({
      name: z.string(),
      type: z.string().nullable(),
      min_amount: z.coerce.number().nullable(),
      is_institutional: z.boolean(),
      start_date: z.string().nullable(),
      end_date: z.string().nullable(),
      standard_periods_returns: z.record(z.string(), numeroONulo).nullable(),
    }),
  ),
});

export interface RentabilidadFondo {
  run: string;
  /** Serie que representa al fondo (la de un inversionista común). */
  serie: string;
  moneda: string;
  rentabilidad: Record<PeriodoRentabilidad, number | null>;
}

/** Monto mínimo hasta el que una serie se considera para cualquier persona. */
const MINIMO_COMUN: Record<string, number> = { CLP: 5_000_000, USD: 5_000 };

type Serie = z.infer<typeof EsquemaRetornos>["share_classes"][number];

/**
 * La serie que representa al fondo en el ranking: vigente, no APV ni institucional y sin monto
 * mínimo alto. Se prefiere la "A" (la de entrada en casi todas las administradoras); si no hay,
 * la más antigua. Las series APV o institucionales cobran menos y rentan más: mezclarlas haría
 * ganar a fondos que una persona común no puede comprar.
 */
export function elegirSerie(series: readonly Serie[], moneda: string): Serie | null {
  const tope = MINIMO_COMUN[moneda] ?? MINIMO_COMUN.CLP!;
  const comunes = series.filter(
    (s) =>
      s.end_date === null &&
      !s.is_institutional &&
      s.type !== "APV" &&
      !/APV|INST/i.test(s.name) &&
      (s.min_amount ?? 0) <= tope &&
      s.standard_periods_returns !== null,
  );
  return (
    comunes.find((s) => s.name.toUpperCase() === "A") ??
    [...comunes].sort((a, b) =>
      (a.start_date ?? "9999").localeCompare(b.start_date ?? "9999"),
    )[0] ??
    null
  );
}

/** Rentabilidades de un fondo según su serie de referencia; `null` si no tiene una serie común. */
export function leerRetornos(json: unknown): RentabilidadFondo | null {
  const leido = EsquemaRetornos.safeParse(json);
  if (!leido.success) {
    throw new ErrorFuente(FUENTE_AAFM.nombre, "retornos", leido.error.issues[0]?.message ?? "");
  }
  const { fund, share_classes } = leido.data;
  const serie = elegirSerie(share_classes, fund.currency);
  if (!serie) return null;
  const retornos = serie.standard_periods_returns!;
  return {
    run: String(fund.run),
    serie: serie.name,
    moneda: fund.currency,
    rentabilidad: Object.fromEntries(
      PERIODOS_RENTABILIDAD.map((p) => {
        const valor = retornos[CLAVE_AAFM[p]] ?? null;
        // El comparador manda "-0.0": se deja en 0 para que no se muestre con signo.
        return [p, valor === null ? null : valor + 0];
      }),
    ) as Record<PeriodoRentabilidad, number | null>,
  };
}

async function pedirJson(ruta: string, dato: string): Promise<unknown> {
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

export async function descargarListadoAafm(): Promise<FondoAafm[]> {
  return leerListadoAafm(await pedirJson("/funds-list/", "listado"));
}

export async function descargarRetornos(fondo: FondoAafm): Promise<RentabilidadFondo | null> {
  return leerRetornos(
    await pedirJson(
      `/fund-series-returns/?fund_ids=${encodeURIComponent(fondo.id)}`,
      `RUN ${fondo.run}`,
    ),
  );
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
