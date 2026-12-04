import { limitar } from "./giro";

/** Hasta cuánto se puede acercar. Hacia afuera no hay zoom: 1 es el plato completo. */
export const ZOOM_MAXIMO = 4;

export interface Punto {
  x: number;
  y: number;
}

/** Cuánto se acercó la vista y qué punto de la pantalla quedó quieto al hacerlo (px). */
export interface Zoom extends Punto {
  escala: number;
}

export const SIN_ZOOM: Zoom = { escala: 1, x: 0, y: 0 };

/** Esquina de la pantalla completa donde empieza lo que se ve. */
export function esquinaVisible({ escala, x, y }: Zoom): Punto {
  const libre = 1 - 1 / escala;
  return { x: x * libre, y: y * libre };
}

interface Dedos {
  /** Cuánto se separaron los dedos: 1,1 es un 10 % más. */
  factor: number;
  /** Punto medio entre los dedos, antes y ahora. */
  antes: Punto;
  ahora: Punto;
}

/**
 * Acerca con dos dedos: lo que estaba entre ellos sigue entre ellos, así que también sirven para moverse.
 * El plato nunca se sale de su zona de la pantalla.
 */
export function pellizcar(
  zoom: Zoom,
  { factor, antes, ahora }: Dedos,
  zona: Punto & { ancho: number; alto: number },
): Zoom {
  const escala = limitar(zoom.escala * factor, 1, ZOOM_MAXIMO);
  if (escala < 1.001) return { escala: 1, ...ahora };
  const esquina = esquinaVisible(zoom);
  const libre = 1 - 1 / escala;
  const fijo = (eje: "x" | "y") =>
    (esquina[eje] + antes[eje] / zoom.escala - ahora[eje] / escala) / libre;
  return {
    escala,
    x: limitar(fijo("x"), zona.x, zona.x + zona.ancho),
    y: limitar(fijo("y"), zona.y, zona.y + zona.alto),
  };
}

/** Giro (rad) con que el zoom termina de soltarse. */
const GIRO_QUE_SUELTA = 0.95;

/** Cuánto zoom queda después de girar: se suelta de a poco, a medida que el plato da la vuelta. */
export function zoomAlGirar(escala: number, giro: number): number {
  const t = limitar(Math.abs(giro) / GIRO_QUE_SUELTA, 0, 1);
  return 1 + (escala - 1) * (1 - t * t * (3 - 2 * t));
}
