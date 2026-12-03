import type { Periodo } from "@/config/periodos";
import type { Sesion } from "@/types/mercado";

/**
 * Fecha base de un periodo en días corridos, para series que existen todos los días (la UF).
 * 1D = día anterior, 1S = 7 días, 1M/3M/1A = mismo día del mes o año anterior (el 31 de marzo
 * menos un mes es el 28 o 29 de febrero), YTD = 31 de diciembre del año anterior.
 */
export function fechaBaseCalendario(fin: string, periodo: Periodo): string {
  const [año, mes, dia] = fin.split("-").map(Number) as [number, number, number];
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  const restarDias = (n: number) => iso(new Date(Date.UTC(año, mes - 1, dia - n)));
  const restarMeses = (n: number) => {
    const ultimoDia = new Date(Date.UTC(año, mes - 1 - n + 1, 0)).getUTCDate();
    return iso(new Date(Date.UTC(año, mes - 1 - n, Math.min(dia, ultimoDia))));
  };
  switch (periodo) {
    case "1D":
      return restarDias(1);
    case "1S":
      return restarDias(7);
    case "1M":
      return restarMeses(1);
    case "3M":
      return restarMeses(3);
    case "YTD":
      return `${año - 1}-12-31`;
    case "1A":
      return restarMeses(12);
  }
}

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
