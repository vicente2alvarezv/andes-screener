/** Sección Fondos mutuos (D44, D45). */

/**
 * Referencia para "Contra el IPSA": el ETF It Now MSCI IPSA de Itaú (Yahoo `CFMITNIPSA.SN`), un
 * fondo mutuo que replica el índice. Su cartera de noviembre 2026: 31 acciones, 99,4 %.
 */
export const RUN_REFERENCIA_IPSA = "9019";

/** Desde qué % en acciones chilenas un fondo trae mapa en la galería (más abajo casi no se ve). */
export const MIN_ACCIONES_MAPA = 20;

/** Escala de color del mapa "Contra el IPSA": diferencia de peso, en puntos porcentuales. */
export const UMBRAL_DIFERENCIA_PP = 4;

/** Resultados que muestra la galería a la vez (son 400 fondos). */
export const MAX_TARJETAS = 60;

/** 6 meses en sesiones bursátiles: la mitad de las 252 de un año (D4). */
export const SESIONES_SEIS_MESES = 126;

/**
 * Periodos del mapa de un fondo, con la explicación que se muestra al elegirlo y la variación que
 * satura el color (la misma escala que el mapa del mercado; 6 meses queda entre 3 meses y 1 año).
 */
export const PERIODOS_FONDO = [
  {
    id: "1D",
    nombre: "Hoy",
    frase: "hoy",
    explicacion: "Cuánto subió o bajó cada acción hoy, desde el cierre del día hábil anterior.",
    umbral: 0.03,
  },
  {
    id: "1S",
    nombre: "1 semana",
    frase: "en una semana",
    explicacion: "Cuánto cambió cada acción en las últimas 5 sesiones de la bolsa.",
    umbral: 0.05,
  },
  {
    id: "1M",
    nombre: "1 mes",
    frase: "en un mes",
    explicacion: "Cuánto cambió cada acción en las últimas 21 sesiones (un mes de bolsa).",
    umbral: 0.08,
  },
  {
    id: "3M",
    nombre: "3 meses",
    frase: "en tres meses",
    explicacion: "Cuánto cambió cada acción en las últimas 63 sesiones.",
    umbral: 0.12,
  },
  {
    id: "6M",
    nombre: "6 meses",
    frase: "en seis meses",
    explicacion: "Cuánto cambió cada acción en las últimas 126 sesiones.",
    umbral: 0.18,
  },
  {
    id: "1A",
    nombre: "1 año",
    frase: "en un año",
    explicacion: "Cuánto cambió cada acción en las últimas 252 sesiones (un año de bolsa).",
    umbral: 0.25,
  },
] as const;

export type PeriodoFondo = (typeof PERIODOS_FONDO)[number]["id"];
