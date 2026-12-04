import type { Periodo } from "@/config/periodos";
import { formatearFecha, formatearPorcentaje } from "@/lib/format";

const TEXTO_PERIODO: Record<Exclude<Periodo, "1D">, string> = {
  "1S": "en una semana",
  "1M": "en un mes",
  "3M": "en tres meses",
  YTD: "este año",
  "1A": "en un año",
};

const DIA_SEMANA = [
  "el domingo",
  "el lunes",
  "el martes",
  "el miércoles",
  "el jueves",
  "el viernes",
  "el sábado",
];

const UN_DIA_EN_MS = 86_400_000;

/**
 * Cuándo fue el movimiento. En 1D depende de la última sesión con datos: a medianoche o un domingo,
 * decir "hoy" sobre el cierre anterior sería falso.
 */
export function cuandoFue(periodo: Periodo, fechaSesion: string, hoy: string): string {
  if (periodo !== "1D") return TEXTO_PERIODO[periodo];
  const dias = Math.round((Date.parse(hoy) - Date.parse(fechaSesion)) / UN_DIA_EN_MS);
  if (dias <= 0) return "hoy";
  if (dias === 1) return "ayer";
  if (dias < 7) return DIA_SEMANA[new Date(fechaSesion).getUTCDay()]!;
  return `el ${formatearFecha(fechaSesion).replace(/ \d{4}$/, "")}`;
}

export interface Titular {
  /** "sube", "bajó", "cerró sin cambios"… */
  verbo: string;
  /** Sin signo: la dirección la dicen el verbo y el color. `null` si no se movió. */
  cifra: string | null;
  cuando: string;
  direccion: 1 | 0 | -1;
}

/** "sube 0,91% hoy": lo que hizo el índice del mercado en el periodo, en una frase. */
export function armarTitular({
  variacion,
  periodo,
  fechaSesion,
  hoy,
  abierta,
}: {
  variacion: number;
  periodo: Periodo;
  fechaSesion: string;
  hoy: string;
  /** Con la bolsa abierta, el movimiento del día todavía está ocurriendo. */
  abierta: boolean;
}): Titular {
  const cuando = cuandoFue(periodo, fechaSesion, hoy);
  const porcentaje = Number((variacion * 100).toFixed(2));
  const direccion = porcentaje > 0 ? 1 : porcentaje < 0 ? -1 : 0;
  const enCurso = periodo === "YTD" || (periodo === "1D" && abierta);

  if (direccion === 0) {
    const verbo = enCurso
      ? "está sin cambios"
      : periodo === "1D"
        ? "cerró sin cambios"
        : "quedó igual";
    return { verbo, cifra: null, cuando, direccion };
  }
  return {
    verbo: direccion > 0 ? (enCurso ? "sube" : "subió") : enCurso ? "baja" : "bajó",
    cifra: formatearPorcentaje(Math.abs(variacion), Math.abs(variacion) >= 0.1 ? 1 : 2),
    cuando,
    direccion,
  };
}

export interface Amplitud {
  suben: number;
  bajan: number;
  iguales: number;
}

/** Cuántas acciones suben y cuántas bajan, con los mismos dos decimales que se ven en pantalla. */
export function contarAmplitud(variaciones: readonly (number | null)[]): Amplitud {
  const cuenta: Amplitud = { suben: 0, bajan: 0, iguales: 0 };
  for (const v of variaciones) {
    if (v === null) continue;
    const visible = Number((v * 100).toFixed(2));
    if (visible > 0) cuenta.suben++;
    else if (visible < 0) cuenta.bajan++;
    else cuenta.iguales++;
  }
  return cuenta;
}
