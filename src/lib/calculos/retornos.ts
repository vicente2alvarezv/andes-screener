import type { Punto, Sesion } from "@/types/mercado";

/** Retornos logarítmicos diarios de una serie de precios: ln(P_t / P_{t-1}). */
export function retornosLog(precios: readonly number[]): number[] {
  const retornos: number[] = [];
  for (let i = 1; i < precios.length; i++) {
    retornos.push(Math.log(precios[i]! / precios[i - 1]!));
  }
  return retornos;
}

/**
 * Precios ajustados de las sesiones que sí tuvieron transacciones. Un precio repetido sin volumen
 * no es información nueva, así que no entra a volatilidades ni regresiones.
 */
export function preciosConTransacciones(sesiones: readonly Sesion[]): number[] {
  return sesiones.filter((s) => s.volumen > 0).map((s) => s.cierreAjustado);
}

/** Días hábiles (lunes a viernes) desde `desde` hasta `hasta`, sin contar `desde`. */
export function diasHabilesEntre(desde: string, hasta: string): number {
  const inicio = Date.parse(`${desde}T00:00:00Z`);
  const fin = Date.parse(`${hasta}T00:00:00Z`);
  let dias = 0;
  for (let t = inicio + 86_400_000; t <= fin; t += 86_400_000) {
    const diaSemana = new Date(t).getUTCDay();
    if (diaSemana !== 0 && diaSemana !== 6) dias++;
  }
  return dias;
}

/**
 * Cruce "as-of": el último valor de la serie con fecha menor o igual a `fecha`, siempre que no
 * tenga más de `maxDiasHabiles` de antigüedad. Nunca interpola. La serie debe venir ordenada.
 */
export function valorAsOf(
  serie: readonly Punto[],
  fecha: string,
  maxDiasHabiles: number,
): number | null {
  let bajo = 0;
  let alto = serie.length - 1;
  let encontrado = -1;
  while (bajo <= alto) {
    const medio = (bajo + alto) >> 1;
    if (serie[medio]!.fecha <= fecha) {
      encontrado = medio;
      bajo = medio + 1;
    } else {
      alto = medio - 1;
    }
  }
  if (encontrado < 0) return null;
  const punto = serie[encontrado]!;
  return diasHabilesEntre(punto.fecha, fecha) <= maxDiasHabiles ? punto.valor : null;
}

/** Alinea una serie a un conjunto de fechas con el cruce as-of; `null` donde no hay dato válido. */
export function alinearSeries(
  fechas: readonly string[],
  serie: readonly Punto[],
  maxDiasHabiles: number,
): (number | null)[] {
  return fechas.map((fecha) => valorAsOf(serie, fecha, maxDiasHabiles));
}
