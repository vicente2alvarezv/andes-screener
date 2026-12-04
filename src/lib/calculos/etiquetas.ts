export type LadoEtiqueta = "derecha" | "izquierda" | "arriba" | "abajo";

interface Caja {
  izquierda: number;
  derecha: number;
  arriba: number;
  abajo: number;
}

const ALTO_TEXTO = 14;
/** Espacio del punto, con su borde. */
const RADIO = 8;

const chocan = (a: Caja, b: Caja) =>
  a.izquierda < b.derecha && b.izquierda < a.derecha && a.arriba < b.abajo && b.arriba < a.abajo;

/**
 * Dónde escribir el nombre de cada punto de un gráfico sin encimar textos ni puntos. `null` = no cabe
 * (el punto queda sin nombre). Los primeros puntos tienen prioridad. Medidas en píxeles. Pura.
 */
export function ubicarEtiquetas(
  puntos: readonly { x: number; y: number; ancho: number; preferido?: LadoEtiqueta }[],
  anchoTotal: number,
): (LadoEtiqueta | null)[] {
  const ocupado: Caja[] = puntos.map(({ x, y }) => ({
    izquierda: x - RADIO,
    derecha: x + RADIO,
    arriba: y - RADIO,
    abajo: y + RADIO,
  }));
  return puntos.map(({ x, y, ancho, preferido }) => {
    const alLado = { arriba: y - ALTO_TEXTO / 2, abajo: y + ALTO_TEXTO / 2 };
    const centrada = { izquierda: x - ancho / 2, derecha: x + ancho / 2 };
    const opciones: [LadoEtiqueta, Caja][] = [
      ["derecha", { izquierda: x + RADIO, derecha: x + RADIO + ancho, ...alLado }],
      ["izquierda", { izquierda: x - RADIO - ancho, derecha: x - RADIO, ...alLado }],
      ["arriba", { ...centrada, arriba: y - RADIO - ALTO_TEXTO, abajo: y - RADIO }],
      ["abajo", { ...centrada, arriba: y + RADIO, abajo: y + RADIO + ALTO_TEXTO }],
    ];
    const enOrden = [...opciones].sort(
      ([a], [b]) => Number(b === preferido) - Number(a === preferido),
    );
    const libre = enOrden.find(
      ([, c]) =>
        c.izquierda >= 0 && c.derecha <= anchoTotal && !ocupado.some((otra) => chocan(c, otra)),
    );
    if (!libre) return null;
    ocupado.push(libre[1]);
    return libre[0];
  });
}
