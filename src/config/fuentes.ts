/** Fuentes de datos en uso y su retraso declarado. Se muestran tal cual en la interfaz y en /acerca. */
export const FUENTE_YAHOO = {
  nombre: "Yahoo Finance",
  oficial: false,
  /**
   * Retraso real de los precios (D56). Para EE.UU., Yahoo declara 15 o 20 min
   * (`exchangeDataDelayedBy`), pero el 2026-12-08, con la bolsa abierta, sus precios tenían segundos
   * de antigüedad: son en tiempo real. La Bolsa de Santiago sí llega con unos 20 min (2026-12-03).
   */
  retrasoMinutos: { chile: 20, internacional: 0 },
  tiempoMaximoMs: 5000,
} as const;

/** Tipo de cambio para el lente de moneda (idea 3): CLP por USD. */
export const SIMBOLO_USD_CLP = "CLP=X";
