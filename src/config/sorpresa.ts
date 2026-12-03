/** Parámetros del mapa de sorpresas (idea 1). Documentados en /acerca y en DECISIONS.md. */
export const CONFIG_SORPRESA = {
  /** Sesiones anteriores al inicio del periodo usadas para estimar la volatilidad diaria. */
  ventanaVolatilidad: 60,
  /** Con menos retornos que esto, la sorpresa es "Datos insuficientes". */
  minimoObservaciones: 40,
  /** La escala de color se recorta en ±3σ. */
  recorte: 3,
  /** Límites inferiores de cada categoría, en σ absolutas. */
  umbrales: { notable: 1, inusual: 2, excepcional: 3 },
  volumenRelativo: {
    /** Promedio para comparar el volumen de un día. */
    ventanaDia: 20,
    /** Promedio para comparar el volumen diario de un periodo más largo. */
    ventanaPeriodo: 60,
  },
  /** Criterio de la lista "Lo inusual de hoy". */
  listaInusual: { zMinimo: 2, volumenRelativoMinimo: 2, maximo: 8 },
} as const;
