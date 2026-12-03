import type { Sesion } from "@/types/mercado";

/**
 * Índice de la última sesión con fecha menor o igual a `fecha`, o -1 si la fecha es anterior a
 * todos los datos. Las sesiones deben venir ordenadas de la más antigua a la más reciente.
 */
export function indiceSesionHasta(sesiones: readonly Sesion[], fecha: string): number {
  let bajo = 0;
  let alto = sesiones.length - 1;
  let encontrado = -1;
  while (bajo <= alto) {
    const medio = (bajo + alto) >> 1;
    if (sesiones[medio]!.fecha <= fecha) {
      encontrado = medio;
      bajo = medio + 1;
    } else {
      alto = medio - 1;
    }
  }
  return encontrado;
}

/**
 * Sesión que sirve de base para medir "desde" una fecha: el último cierre con datos en esa fecha o
 * antes. Un fin de semana o feriado resuelve al cierre hábil anterior (idea 5).
 */
export function resolverFechaBase(sesiones: readonly Sesion[], fecha: string): Sesion | null {
  const indice = indiceSesionHasta(sesiones, fecha);
  return indice >= 0 ? sesiones[indice]! : null;
}
