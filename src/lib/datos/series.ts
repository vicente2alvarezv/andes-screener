import { cacheLife } from "next/cache";
import { FUENTE_YAHOO } from "@/config/fuentes";
import { obtenerSerieUf } from "@/lib/providers/sii";
import { proveedorYahoo } from "@/lib/providers/yahoo";
import type {
  Fundamentales,
  OpcionesSerie,
  RangoHistorico,
  SerieDiaria,
} from "@/lib/providers/tipos";

/**
 * Serie diaria con caché de servidor: se vuelve a pedir a la fuente como máximo cada
 * `revalidarCada` segundos, aunque lleguen muchas visitas.
 */
export async function obtenerSerieCacheada(
  simbolo: string,
  rango: RangoHistorico,
  opciones: OpcionesSerie = {},
): Promise<SerieDiaria> {
  "use cache";
  cacheLife({ stale: 60, revalidate: FUENTE_YAHOO.revalidarCada, expire: 3600 });
  return proveedorYahoo.obtenerSerieDiaria(simbolo, rango, opciones);
}

/** Capitalización, P/U, dividendos y 52 semanas de varios símbolos en una sola petición. */
export async function obtenerFundamentalesCacheados(
  simbolos: readonly string[],
): Promise<Fundamentales[]> {
  "use cache";
  cacheLife({ stale: 60, revalidate: FUENTE_YAHOO.revalidarCada, expire: 3600 });
  return proveedorYahoo.obtenerFundamentales(simbolos);
}

/** UF del SII (año en curso y anterior). Cambia una vez al día: caché de 6 horas. */
export async function obtenerUfCacheada(añoActual: number): Promise<SerieDiaria> {
  "use cache";
  cacheLife({ stale: 300, revalidate: 6 * 3600, expire: 24 * 3600 });
  return obtenerSerieUf(añoActual);
}

/** Ejecuta `tarea` sobre cada elemento con un máximo de `limite` a la vez, conservando el orden. */
export async function mapearConLimite<T, R>(
  elementos: readonly T[],
  limite: number,
  tarea: (elemento: T) => Promise<R>,
): Promise<R[]> {
  const resultados = new Array<R>(elementos.length);
  let siguiente = 0;
  async function trabajador() {
    while (siguiente < elementos.length) {
      const i = siguiente++;
      resultados[i] = await tarea(elementos[i]!);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limite, elementos.length) }, trabajador));
  return resultados;
}
