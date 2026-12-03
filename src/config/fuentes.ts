/** Fuentes de datos en uso y su retraso declarado. Se muestran tal cual en la interfaz y en /acerca. */
export const FUENTE_YAHOO = {
  nombre: "Yahoo Finance",
  oficial: false,
  /** Retraso declarado por Yahoo (`exchangeDataDelayedBy`), verificado el 2026-12-03. */
  retrasoMinutos: { chile: 20, internacional: 15 },
  tiempoMaximoMs: 5000,
} as const;

/** Tipo de cambio para el lente de moneda (idea 3): CLP por USD. */
export const SIMBOLO_USD_CLP = "CLP=X";
