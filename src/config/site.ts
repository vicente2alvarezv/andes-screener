/**
 * Identidad del producto. Cambiar el nombre de la app es cambiar este archivo.
 */
export const SITE = {
  nombre: "Andes",
  nombreCompleto: "Andes Screener",
  descripcion:
    "Todo lo que se movió hoy en la bolsa chilena y en Wall Street, en una pantalla, con contexto.",
  locale: "es-CL",
  zonaHoraria: "America/Santiago",
  avisoLegal:
    "Información referencial con fines educativos. No constituye recomendación de inversión. Los datos pueden tener retraso.",
  repositorio: "https://github.com/vicente2alvarezv/andes-screener",
} as const;

/** Clave de localStorage para el tema elegido por la persona. */
export const CLAVE_TEMA = "andes-tema";

/** Cookie con el último mercado visitado, para que "/" lleve de vuelta a él. */
export const COOKIE_MERCADO = "andes_mercado";
