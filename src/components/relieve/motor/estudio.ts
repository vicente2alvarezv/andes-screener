import {
  BackSide,
  BoxGeometry,
  Color,
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  type Texture,
  type WebGLRenderer,
} from "three";

/** Paneles de luz de un estudio de fotografía: [ancho, alto, x, y, z, intensidad, color]. */
const PANELES: [number, number, number, number, number, number, number][] = [
  // Caja de luz sobre quien mira: brilla en los cantos de adelante. Las tapas planas reflejan la pared
  // oscura de atrás, así sus colores quedan limpios.
  [9, 3.2, -1, 9, 5.5, 8, 0xffffff],
  // Velo tenue detrás: les da a las tapas un degradé que cambia de una a otra.
  [12, 5, 4, 10, -9, 0.42, 0xdfe9ff],
  // Horizonte de atrás: perfila los cantos de más lejos.
  [16, 0.9, 0, 1.6, -11, 6, 0xffffff],
  // Tira cálida a la izquierda y contraluz frío a la derecha.
  [2, 7, -10, 4, -1, 6, 0xffe8cf],
  [1.4, 7, 10, 3.2, -2, 7, 0xbfd9ff],
  // Relleno suave al frente, para que las caras de adelante no queden negras.
  [12, 2.4, 0, 1.8, 11, 1.7, 0xf1f5ff],
];

/** Lo que se refleja en el plato: una sala oscura o una clara, con las mismas lámparas. */
export function crearEstudio(render: WebGLRenderer, clara: boolean): Texture {
  const sala = new Scene();
  const pared = new Mesh(
    new BoxGeometry(30, 22, 30),
    new MeshBasicMaterial({
      color: clara ? new Color(0.62, 0.64, 0.67) : new Color(0.05, 0.055, 0.066),
      side: BackSide,
    }),
  );
  pared.position.y = 5;
  sala.add(pared);
  for (const [ancho, alto, x, y, z, intensidad, color] of PANELES) {
    const panel = new Mesh(
      new PlaneGeometry(ancho, alto),
      new MeshBasicMaterial({
        color: new Color(color).multiplyScalar(intensidad),
        side: DoubleSide,
      }),
    );
    panel.position.set(x, y, z);
    panel.lookAt(0, 0, 0);
    sala.add(panel);
  }
  const generador = new PMREMGenerator(render);
  const { texture } = generador.fromScene(sala, 0.018);
  generador.dispose();
  sala.traverse((o) => {
    if (o instanceof Mesh) {
      o.geometry.dispose();
      o.material.dispose();
    }
  });
  return texture;
}
