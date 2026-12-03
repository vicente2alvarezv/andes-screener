import type { Periodo } from "./periodos";

/**
 * Variación (como fracción) que alcanza el color más intenso del mapa, por periodo: un ±3 % en un
 * día no equivale a un ±3 % en un año. Más allá del umbral, el color se satura.
 */
export const UMBRAL_COLOR_PCT: Record<Periodo, number> = {
  "1D": 0.03,
  "1S": 0.05,
  "1M": 0.08,
  "3M": 0.12,
  YTD: 0.2,
  "1A": 0.25,
};

/** En modo sorpresa (idea 1) la escala es fija en σ. */
export const UMBRAL_COLOR_SIGMA = 3;

/** Modos de color del mapa (`?color=`). */
export const MODOS_COLOR = ["pct", "sigma"] as const;
export type ModoColor = (typeof MODOS_COLOR)[number];

export function esModoColor(valor: unknown): valor is ModoColor {
  return typeof valor === "string" && (MODOS_COLOR as readonly string[]).includes(valor);
}
