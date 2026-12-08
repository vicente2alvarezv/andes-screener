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
 * Memoria corta de la instancia: cambiar de periodo no vuelve a pedir las mismas series. La caché
 * que comparten todas las visitas es la del resultado calculado (ver `mercado-chile.ts`, D29).
 */
const MEMORIA_MS = 60_000;
const memoria = new Map<string, { hasta: number; valor: unknown }>();

async function recordar<T>(clave: string, pedir: () => Promise<T>): Promise<T> {
  const guardado = memoria.get(clave);
  if (guardado && guardado.hasta > Date.now()) return guardado.valor as T;
  const valor = await pedir();
  memoria.set(clave, { hasta: Date.now() + MEMORIA_MS, valor });
  return valor;
}

export function obtenerSerie(
  simbolo: string,
  rango: RangoHistorico,
  opciones: OpcionesSerie = {},
): Promise<SerieDiaria> {
  return recordar(`serie:${simbolo}:${rango}:${opciones.completarConIntradia ?? false}`, () =>
    proveedorYahoo.obtenerSerieDiaria(simbolo, rango, opciones),
  );
}

/** Capitalización, P/U, dividendos y 52 semanas de varios símbolos en una sola petición. */
export function obtenerFundamentales(simbolos: readonly string[]): Promise<Fundamentales[]> {
  return recordar(`fundamentales:${simbolos.join(",")}`, () =>
    obtenerFundamentalesSinMemoria(simbolos),
  );
}

/** Igual, pero siempre pregunta a la fuente: para los precios frescos (D55), que tienen su caché. */
export function obtenerFundamentalesSinMemoria(
  simbolos: readonly string[],
): Promise<Fundamentales[]> {
  // La librería no tiene tiempo máximo: una visita quedó colgada 300 s esperándola (D29).
  return Promise.race([
    proveedorYahoo.obtenerFundamentales(simbolos),
    new Promise<never>((_, rechazar) =>
      setTimeout(() => rechazar(new Error("sin respuesta")), FUENTE_YAHOO.tiempoMaximoMs),
    ),
  ]);
}

/** UF del SII (año en curso y anterior). Cambia una vez al día: caché de 6 horas. */
export async function obtenerUfCacheada(añoActual: number): Promise<SerieDiaria> {
  "use cache: remote";
  cacheLife({ stale: 300, revalidate: 6 * 3600, expire: 7 * 24 * 3600 });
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
