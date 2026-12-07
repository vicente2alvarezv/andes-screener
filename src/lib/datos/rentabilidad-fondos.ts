import { cacheLife } from "next/cache";
import {
  descargarDiasDeSerie,
  descargarReporteDiario,
  descargarUltimaFecha,
  FUENTE_AAFM,
  rentabilidadesDelDia,
  type DiaSerie,
  type RentabilidadFondo,
} from "@/lib/providers/aafm";
import { ErrorFuente } from "@/lib/providers/tipos";

const FUENTE = { nombre: "AAFM, con datos de RiskAmerica", url: FUENTE_AAFM.url } as const;

/** Con menos fondos que esto, el reporte llegó incompleto y el ranking quedaría sesgado. */
const MINIMO_FONDOS = 300;

/** La AAFM publica una vez al día: basta con revisar una vez al día. */
const vidaDiaria = () => cacheLife({ stale: 3600, revalidate: 24 * 3600, expire: 7 * 24 * 3600 });

export interface RentabilidadesFondos {
  fuente: typeof FUENTE;
  /** Último día con datos en el comparador. */
  fecha: string;
  fondos: RentabilidadFondo[];
}

/**
 * Rentabilidad de cada fondo mutuo según la AAFM (D48, D49): un solo reporte del último día, ~29
 * pedidos. Si falla, se sigue sirviendo el último que llegó bien (un error no queda en caché).
 */
export async function obtenerRentabilidadesFondos(): Promise<RentabilidadesFondos> {
  "use cache: remote";
  vidaDiaria();
  const inicio = Date.now();
  const fecha = await descargarUltimaFecha();
  if (!fecha) throw new ErrorFuente(FUENTE_AAFM.nombre, "última fecha", "sin fecha");
  const fondos = rentabilidadesDelDia(await descargarReporteDiario(fecha));
  if (fondos.length < MINIMO_FONDOS) {
    throw new ErrorFuente(FUENTE_AAFM.nombre, "reporte", `solo ${fondos.length} fondos`);
  }
  console.info(`[aafm] ${fondos.length} fondos del ${fecha} en ${Date.now() - inicio} ms`);
  return { fuente: FUENTE, fecha, fondos };
}

export interface HistoriaFondo {
  fuente: typeof FUENTE;
  rentabilidad: RentabilidadFondo;
  /** Último día con datos. */
  fecha: string;
  /** Rentabilidad de cada día del último año y algo más, de la serie de referencia. */
  dias: DiaSerie[];
}

/** Días antes de un año que se piden de más, para que el gráfico de 1 año tenga su punto de partida. */
const MARGEN_DIAS = 7;

/** Rentabilidad de un fondo y la de cada día de su último año; `null` si la AAFM no lo tiene. */
export async function obtenerHistoriaFondo(run: string): Promise<HistoriaFondo | null> {
  "use cache: remote";
  vidaDiaria();
  const { fecha, fondos } = await obtenerRentabilidadesFondos();
  const rentabilidad = fondos.find((f) => f.run === run);
  if (!rentabilidad) return null;
  const [año, mes, dia] = fecha.split("-").map(Number) as [number, number, number];
  const desde = new Date(Date.UTC(año - 1, mes - 1, dia - MARGEN_DIAS)).toISOString().slice(0, 10);
  const dias = await descargarDiasDeSerie(rentabilidad.idSerie, desde, fecha);
  return { fuente: FUENTE, rentabilidad, fecha, dias };
}
