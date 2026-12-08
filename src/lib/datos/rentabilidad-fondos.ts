import { cacheLife } from "next/cache";
import {
  descargarDiasDeSerie,
  descargarReporteDiario,
  descargarUltimaFecha,
  FUENTE_AAFM,
  rentabilidadesDelDia,
  type DiaSerie,
  type RentabilidadFondo,
  ultimoDiaCompleto,
} from "@/lib/providers/aafm";
import { ErrorFuente } from "@/lib/providers/tipos";

const FUENTE = { nombre: "AAFM, con datos de RiskAmerica", url: FUENTE_AAFM.url } as const;

/** Con menos fondos que esto, el reporte llegó incompleto y el ranking quedaría sesgado. */
const MINIMO_FONDOS = 300;

/** La AAFM publica una vez al día: basta con revisar una vez al día. */
const vidaDiaria = () => cacheLife({ stale: 3600, revalidate: 24 * 3600, expire: 7 * 24 * 3600 });

export interface RentabilidadesFondos {
  fuente: typeof FUENTE;
  /** Último día completo en el comparador (si el último vino a medias, el anterior). */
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
  const ultima = await descargarUltimaFecha();
  if (!ultima) throw new ErrorFuente(FUENTE_AAFM.nombre, "última fecha", "sin fecha");
  // Si el último día vino a medias, se usa el último completo (y se dice cuál en `fecha`).
  const completo = await ultimoDiaCompleto(
    ultima,
    async (dia) => rentabilidadesDelDia(await descargarReporteDiario(dia)),
    MINIMO_FONDOS,
  );
  if (!completo) {
    throw new ErrorFuente(FUENTE_AAFM.nombre, "reporte", `ningún día completo desde el ${ultima}`);
  }
  const { fecha, fondos } = completo;
  console.info(`[aafm] ${fondos.length} fondos del ${fecha} en ${Date.now() - inicio} ms`);
  return { fuente: FUENTE, fecha, fondos: [...fondos] };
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
