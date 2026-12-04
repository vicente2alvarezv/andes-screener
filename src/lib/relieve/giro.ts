/**
 * Física del plato giratorio: dónde descansa, cómo frena y cuándo la rueda del mouse lo mueve.
 * Los ángulos están en radianes; 0 es el plato visto de frente.
 */

/** Un cuarto de vuelta. Los textos se reorientan cada vez que el plato pasa a otro cuarto. */
export const CUARTO = Math.PI / 2;

/** Desde qué lado se mira el plato: 0 de frente, 1 desde la derecha, 2 desde atrás, 3 desde la izquierda. */
export type Cuarto = 0 | 1 | 2 | 3;

export function cuartoDe(angulo: number): Cuarto {
  return (((Math.round(angulo / CUARTO) % 4) + 4) % 4) as Cuarto;
}

export function limitar(valor: number, minimo: number, maximo: number): number {
  return Math.max(minimo, Math.min(maximo, valor));
}

/**
 * Dónde descansa el plato: en cada cuarto de vuelta, un poco girado (`desvio`) para que la punta
 * izquierda o la derecha quede abajo. Con `direccion` no vuelve atrás respecto del empujón.
 */
export function paradaCercana(angulo: number, desvio: number, direccion = 0): number {
  const centro = Math.round(angulo / CUARTO);
  const paradas = [-1, 0, 1].flatMap((i) => {
    const derecho = (centro + i) * CUARTO;
    return desvio === 0 ? [derecho] : [derecho - desvio, derecho + desvio];
  });
  return paradas
    .filter((p) => direccion === 0 || (p - angulo) * direccion > -0.08)
    .reduce((mejor, p) => (Math.abs(p - angulo) < Math.abs(mejor - angulo) ? p : mejor));
}

/** Parada a la que llega el plato cuando el dedo lo suelta con cierta velocidad (rad/s). */
export function paradaAlSoltar(angulo: number, velocidad: number, desvio: number): number {
  const direccion = Math.abs(velocidad) > 0.7 ? Math.sign(velocidad) : 0;
  return paradaCercana(angulo + limitar(velocidad / 4.4, -3.3, 3.3), desvio, direccion);
}

export interface EstadoGiro {
  angulo: number;
  velocidad: number;
}

/** Resorte con amortiguación crítica: conserva el impulso del dedo y frena sin rebotar. */
export function avanzarResorte(
  { angulo, velocidad }: EstadoGiro,
  destino: number,
  segundos: number,
): EstadoGiro {
  const rigidez = 5.2;
  const distancia = angulo - destino;
  const impulso = velocidad + rigidez * distancia;
  const freno = Math.exp(-rigidez * segundos);
  return {
    angulo: destino + (distancia + impulso * segundos) * freno,
    velocidad: (velocidad - rigidez * impulso * segundos) * freno,
  };
}

/** Radianes que gira el plato por cada píxel de la rueda del mouse. */
const GIRO_POR_PIXEL = 0.0034;
/** Tras este giro la rueda vuelve a mover la página: el plato nunca atrapa a quien quiere bajar. */
const GIRO_MAXIMO_RUEDA = Math.PI * 1.25;

export interface EventoRueda {
  deltaX: number;
  deltaY: number;
  /** Pellizco en el panel táctil (el gesto de acercar). */
  pellizco: boolean;
  /** La página está arriba del todo, con el plato a la vista. */
  paginaArriba: boolean;
}

/**
 * Decide si la rueda gira el plato o mueve la página. Gira con la página arriba del todo, hasta
 * completar un tramo; después la página sigue su curso. De lado o pellizcando, siempre gira.
 *
 * `gastado` es lo que ya giró hacia abajo; se devuelve actualizado.
 */
export function usarRueda(evento: EventoRueda, gastado: number): { giro: number; gastado: number } {
  const { deltaX, deltaY, pellizco, paginaArriba } = evento;
  const deLado = Math.abs(deltaX) > Math.abs(deltaY);
  // Un pellizco llega como muchos movimientos muy chicos.
  const avance = deLado ? deltaX : pellizco ? deltaY * 4 : deltaY;
  const giro = limitar(avance, -120, 120) * GIRO_POR_PIXEL;
  if (deLado || pellizco) return { giro, gastado };
  if (!paginaArriba) return { giro: 0, gastado: 0 };
  if (deltaY <= 0) return { giro, gastado: 0 };
  if (gastado >= GIRO_MAXIMO_RUEDA) return { giro: 0, gastado };
  return { giro, gastado: gastado + giro };
}
