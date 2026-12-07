import { cacheLife } from "next/cache";
import { armarSistema, type SeriesCuota, type SistemaAfp } from "@/lib/calculos/afp";
import { fechaEnZona } from "@/lib/providers/reparacion";
import {
  descargarCarteraAgregada,
  descargarIndiceCarteras,
  descargarRentabilidad,
  descargarValoresCuota,
  FUENTE_SP,
  TIPOS_FONDO,
  type AfpId,
  type CarteraAfp,
  type PuntoCuota,
  type RentabilidadMensual,
  type TipoFondo,
} from "@/lib/providers/sp-afp";
import { ErrorFuente } from "@/lib/providers/tipos";

export const FUENTE_AFP = {
  nombre: FUENTE_SP.nombre,
  url: FUENTE_SP.web,
  cuotas: FUENTE_SP.publica.cuotas,
  rentabilidad: FUENTE_SP.publica.rentabilidad,
  comisiones: FUENTE_SP.publica.comisiones,
} as const;

/** Meses hacia atrás que se prueban: la SP publica la cartera de un mes hacia el día 10 del siguiente. */
const MESES_A_PROBAR = 3;

const registrar = (dato: string) => (error: unknown) => {
  console.error(`[afp] ${dato}`, error instanceof Error ? error.message : error);
  return null;
};

/** "2026-12" → "202611". */
function mesesAnteriores(hoy: string, cuantos: number): string[] {
  let año = Number(hoy.slice(0, 4));
  let mes = Number(hoy.slice(5, 7));
  const meses: string[] = [];
  for (let i = 0; i < cuantos; i++) {
    mes -= 1;
    if (mes === 0) {
      mes = 12;
      año -= 1;
    }
    meses.push(`${año}${String(mes).padStart(2, "0")}`);
  }
  return meses;
}

/** La cartera de los cinco fondos del último mes publicado. */
async function descargarCarteras(hoy: string): Promise<Record<TipoFondo, CarteraAfp>> {
  for (const periodo of mesesAnteriores(hoy, MESES_A_PROBAR)) {
    const enlaces = await descargarIndiceCarteras(periodo);
    if (!enlaces) continue;
    const carteras = await Promise.all(
      TIPOS_FONDO.map((t) => descargarCarteraAgregada(enlaces[t], t)),
    );
    return Object.fromEntries(TIPOS_FONDO.map((t, i) => [t, carteras[i]])) as Record<
      TipoFondo,
      CarteraAfp
    >;
  }
  throw new ErrorFuente(FUENTE_SP.nombre, "cartera", "sin meses publicados");
}

export interface DatosAfp extends SistemaAfp {
  fuente: typeof FUENTE_AFP;
}

const hoyEnChile = () => fechaEnZona(Date.now() / 1000, "America/Santiago");

/*
 * Cada estadística se guarda por separado y una descarga fallida lanza un error, que no queda en
 * caché: si la SP cae un rato, se sigue sirviendo lo último que llegó bien en vez de "sin datos".
 */

type CuotasGuardadas = Record<TipoFondo, Record<AfpId, PuntoCuota[]> | null>;

/** La SP confirma los valores cuota una vez al día. */
async function obtenerCuotas(): Promise<CuotasGuardadas> {
  "use cache: remote";
  cacheLife({ stale: 3600, revalidate: 6 * 3600, expire: 7 * 24 * 3600 });
  const hoy = hoyEnChile();
  const series = await Promise.all(
    TIPOS_FONDO.map((t) => descargarValoresCuota(t, hoy).catch(registrar(`cuotas ${t}`))),
  );
  if (series.every((s) => s === null)) {
    throw new ErrorFuente(FUENTE_SP.nombre, "valores cuota", "no respondió ningún fondo");
  }
  return Object.fromEntries(
    TIPOS_FONDO.map((t, i) => [t, series[i] ? Object.fromEntries(series[i]) : null]),
  ) as CuotasGuardadas;
}

/** Rentabilidad y cartera cambian una vez al mes: basta con revisarlas una vez al día. */
async function obtenerRentabilidad(): Promise<RentabilidadMensual> {
  "use cache: remote";
  cacheLife({ stale: 3600, revalidate: 24 * 3600, expire: 14 * 24 * 3600 });
  return descargarRentabilidad();
}

async function obtenerCarteras(): Promise<Record<TipoFondo, CarteraAfp>> {
  "use cache: remote";
  cacheLife({ stale: 3600, revalidate: 24 * 3600, expire: 14 * 24 * 3600 });
  return descargarCarteras(hoyEnChile());
}

/**
 * Las 7 AFP con sus cinco fondos. Si una estadística falla, las otras se muestran igual y la que
 * falta queda en `null`. Solo si no llegan ni valores cuota ni rentabilidad es un error.
 */
export async function obtenerDatosAfp(): Promise<DatosAfp> {
  const [guardadas, rentabilidad, carteras] = await Promise.all([
    obtenerCuotas().catch(registrar("cuotas")),
    obtenerRentabilidad().catch(registrar("rentabilidad")),
    obtenerCarteras().catch(registrar("cartera")),
  ]);
  if (guardadas === null && rentabilidad === null) {
    throw new ErrorFuente(FUENTE_SP.nombre, "afp", "no respondió ninguna estadística");
  }
  const cuotas = Object.fromEntries(
    TIPOS_FONDO.map((t) => {
      const porAfp = guardadas?.[t];
      return [t, porAfp ? new Map(Object.entries(porAfp) as [AfpId, PuntoCuota[]][]) : null];
    }),
  ) as SeriesCuota;
  return { fuente: FUENTE_AFP, ...armarSistema(cuotas, rentabilidad, carteras) };
}
