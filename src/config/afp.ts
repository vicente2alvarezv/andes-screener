import type { TipoFondo } from "@/lib/providers/sp-afp";

/** Periodos de rentabilidad real que publica la SP y que se pueden pintar en el mapa. */
export const PERIODOS_AFP = [
  { id: "mes", nombre: "Último mes" },
  { id: "año", nombre: "En el año" },
  { id: "doceMeses", nombre: "12 meses" },
] as const;
export type PeriodoAfp = (typeof PERIODOS_AFP)[number]["id"];

/** Rentabilidad (en %) que satura el color del mapa: un mes se mueve mucho menos que un año. */
export const UMBRAL_COLOR_AFP: Record<PeriodoAfp, number> = { mes: 3, año: 10, doceMeses: 10 };

export const FONDO_POR_DEFECTO: TipoFondo = "C";
export const PERIODO_AFP_POR_DEFECTO: PeriodoAfp = "doceMeses";

/** Cómo se describe cada fondo: del que más invierte en acciones al que menos. */
export const DESCRIPCION_FONDO: Record<TipoFondo, { riesgo: string; resumen: string }> = {
  A: { riesgo: "Más riesgoso", resumen: "Mayoría en acciones: sube y baja más." },
  B: { riesgo: "Riesgoso", resumen: "Más acciones que bonos." },
  C: { riesgo: "Intermedio", resumen: "Mitad y mitad, aproximadamente." },
  D: { riesgo: "Conservador", resumen: "Más bonos que acciones." },
  E: { riesgo: "Más conservador", resumen: "Casi todo en bonos: se mueve menos." },
};

/**
 * Reforma de pensiones: en abril de 2027 las cuentas pasan de los fondos A a E a fondos
 * generacionales. Verificado el 2026-12-07 en la propuesta de norma publicada por la SP.
 */
export const CAMBIO_FONDOS_GENERACIONALES = {
  cuando: "abril de 2027",
  url: "https://www.spensiones.cl/portal/institucional/594/w3-article-17292.html",
} as const;
