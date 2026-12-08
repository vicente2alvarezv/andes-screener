import { cacheLife } from "next/cache";
import {
  diasHabiles,
  retornosSemanales,
  sumarDias,
  trimestresEntre,
  valoresEn,
} from "@/lib/calculos/series-fondos";
import { descargarDiasDeSerie, FUENTE_AAFM, type DiaSerie } from "@/lib/providers/aafm";
import { ErrorFuente } from "@/lib/providers/tipos";
import { fechaEnZona } from "@/lib/providers/reparacion";
import { obtenerCarterasConClave, obtenerGaleriaFondos } from "./fondos";
import { obtenerRentabilidadesFondos } from "./rentabilidad-fondos";
import { viernesAnteriores } from "./retornos-semanales";
import { mapearConLimite } from "./series";

/** Un año de semanas y una de margen: el optimizador de Cumbre pide al menos 52 (D50). */
export const SEMANAS_FONDOS = 53;
/** Días hacia atrás del valor cuota diario. */
const DIAS_VALORES = 372;
/** Fondos a la vez. Cada uno pide sus trimestres uno tras otro: a lo más 6 pedidos simultáneos. */
const FONDOS_A_LA_VEZ = 6;
/** Con menos fondos que esto la respuesta queda incompleta: mejor un 502. */
const MINIMO_FONDOS = 300;

/**
 * Días de una serie en un trimestre. Los trimestres cerrados no cambian y se guardan por meses:
 * así, después de la primera carga, cada día solo se pide el trimestre en curso (un pedido por
 * fondo, ~425 al día) en vez del año completo.
 */
async function trimestreDeSerie(
  idSerie: string,
  inicio: string,
  fin: string,
  cerrado: boolean,
): Promise<DiaSerie[]> {
  "use cache: remote";
  cacheLife(
    cerrado
      ? { stale: 24 * 3600, revalidate: 30 * 24 * 3600, expire: 400 * 24 * 3600 }
      : { stale: 3600, revalidate: 24 * 3600, expire: 7 * 24 * 3600 },
  );
  return descargarDiasDeSerie(idSerie, inicio, fin);
}

export interface FondoConSeries {
  run: string;
  nombre: string;
  nombreLargo?: string;
  administradora: string | null;
  /** Tipo de fondo según la AAFM. */
  categoria: string | null;
  serie: string;
  moneda: string;
  /** Retorno de cada semana de `viernes`, en decimal; `null` si no hay dato. */
  retornos: (number | null)[];
  /** Valor cuota de cada fecha de `dias`; `null` si no hay dato (nunca se rellena). */
  valores: (number | null)[];
  /** Acciones que Andes cotiza dentro del fondo, en % del activo. */
  cartera: { clave: string; porcentaje: number }[];
}

export interface SeriesFondos {
  fuente: { nombre: string; url: string };
  /** El mismo viernes que `hasta` en `/api/retornos`. */
  hasta: string;
  /** Los `SEMANAS_FONDOS + 1` viernes: el retorno k va de `viernes[k]` a `viernes[k + 1]`. */
  viernes: string[];
  /** Días hábiles del último año, hasta `hasta`. */
  dias: string[];
  fondos: FondoConSeries[];
}

/** Retornos semanales y valor cuota diario de cada fondo, para Cumbre (D50). */
export async function obtenerSeriesFondos(): Promise<SeriesFondos> {
  "use cache: remote";
  cacheLife({ stale: 3600, revalidate: 24 * 3600, expire: 7 * 24 * 3600 });
  const inicio = Date.now();
  const hoy = fechaEnZona(Date.now() / 1000, "America/Santiago");
  const viernes = viernesAnteriores(hoy, SEMANAS_FONDOS + 1);
  const hasta = viernes.at(-1)!;
  const dias = diasHabiles(sumarDias(hasta, -DIAS_VALORES), hasta);
  const desde = [viernes[0]!, dias[0]!].sort()[0]!;

  const [rentabilidades, galeria, carteras] = await Promise.all([
    obtenerRentabilidadesFondos(),
    obtenerGaleriaFondos(),
    obtenerCarterasConClave(),
  ]);
  // Hasta el último día que la AAFM tiene: un trimestre que termina antes está cerrado.
  const tope = rentabilidades.fecha < hasta ? rentabilidades.fecha : hasta;
  const trimestres = trimestresEntre(sumarDias(desde, -7), tope);
  const fichaDe = new Map(galeria.fondos.map((f) => [f.run, f]));
  const conFicha = rentabilidades.fondos.filter((r) => fichaDe.has(r.run));

  let fallidos = 0;
  const fondos = await mapearConLimite(conFicha, FONDOS_A_LA_VEZ, async (r) => {
    try {
      const diasSerie: DiaSerie[] = [];
      for (const t of trimestres) {
        diasSerie.push(...(await trimestreDeSerie(r.idSerie, t.inicio, t.fin, t.cerrado)));
      }
      const ficha = fichaDe.get(r.run)!;
      const fondo: FondoConSeries = {
        run: r.run,
        nombre: ficha.nombre,
        ...(ficha.nombreLargo ? { nombreLargo: ficha.nombreLargo } : {}),
        administradora: ficha.administradora ?? null,
        categoria: r.tipo,
        serie: r.serie,
        moneda: r.moneda,
        retornos: retornosSemanales(diasSerie, viernes),
        valores: valoresEn(diasSerie, dias),
        cartera: carteras[r.run] ?? [],
      };
      return fondo;
    } catch (error) {
      fallidos += 1;
      console.error("[series-fondos]", r.run, error instanceof Error ? error.message : error);
      return null;
    }
  });
  const completos = fondos.filter((f): f is FondoConSeries => f !== null);
  if (completos.length < MINIMO_FONDOS) {
    throw new ErrorFuente(
      FUENTE_AAFM.nombre,
      "series",
      `solo ${completos.length} fondos (${fallidos} fallaron)`,
    );
  }
  console.info(
    `[series-fondos] ${completos.length} fondos, ${fallidos} fallidos, en ${Date.now() - inicio} ms`,
  );
  return {
    fuente: {
      nombre: "AAFM, con datos de RiskAmerica; carteras de la CMF",
      url: FUENTE_AAFM.url,
    },
    hasta,
    viernes,
    dias,
    fondos: completos,
  };
}
