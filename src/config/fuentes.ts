/** Fuentes de datos en uso y su retraso declarado. Se muestran tal cual en la interfaz y en /acerca. */
export const FUENTE_YAHOO = {
  nombre: "Yahoo Finance",
  oficial: false,
  /** Retraso declarado por Yahoo (`exchangeDataDelayedBy`), verificado el 2026-12-03. */
  retrasoMinutos: { chile: 20, internacional: 15 },
  /** Cada cuánto se vuelve a pedir una serie mientras hay visitas (segundos). */
  revalidarCada: 120,
  /** Con la bolsa cerrada, la página se refresca cada 5 min (dólar, cobre y noticias siguen). */
  refrescoConBolsaCerrada: 300,
  tiempoMaximoMs: 8000,
  /** Peticiones simultáneas máximas a Yahoo, para no gatillar sus límites. */
  concurrencia: 4,
} as const;

/** Tipo de cambio para el lente de moneda (idea 3): CLP por USD. */
export const SIMBOLO_USD_CLP = "CLP=X";
