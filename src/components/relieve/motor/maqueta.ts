import {
  ExtrudeGeometry,
  MeshLambertMaterial,
  Shape,
  type BufferGeometry,
  type IUniform,
  type Mesh,
  type Texture,
} from "three";
import type { Rectangulo } from "@/lib/calculos/heatmap";
import { CUARTO } from "@/lib/relieve/giro";

/** Malla de un bloque: la tapa (con sus textos) y las paredes. */
export type MallaBloque = Mesh<BufferGeometry, [MeshLambertMaterial, MeshLambertMaterial]>;

/** Uniforms compartidos por todas las tapas, para fundir una lámina de textos en la siguiente. */
export interface Fundido {
  siguiente: IUniform<Texture | null>;
  avance: IUniform<number>;
}

export function crearTapa(lamina: Texture | null, fundido: Fundido): MeshLambertMaterial {
  const material = new MeshLambertMaterial({ map: lamina });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.laminaSiguiente = fundido.siguiente;
    shader.uniforms.avance = fundido.avance;
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <map_pars_fragment>",
        "#include <map_pars_fragment>\nuniform sampler2D laminaSiguiente;\nuniform float avance;",
      )
      .replace(
        "#include <map_fragment>",
        "diffuseColor *= mix(texture2D(map, vMapUv), texture2D(laminaSiguiente, vMapUv), avance);",
      );
  };
  return material;
}

/** Paredes de un bloque: más oscuras abajo, para que la altura se lea de un vistazo. */
export function crearPared(): MeshLambertMaterial {
  const material = new MeshLambertMaterial();
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying float vAltura;")
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvAltura = (modelMatrix * vec4(position, 1.0)).y;",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vAltura;")
      .replace(
        "#include <dithering_fragment>",
        "#include <dithering_fragment>\ngl_FragColor.rgb *= mix(0.4, 1.1, clamp(vAltura / 2.1, 0.0, 1.0));",
      );
  };
  return material;
}

/**
 * Prisma de esquinas redondeadas, centrado en el origen. Conserva en sus coordenadas de textura el lugar
 * que ocupa en el plato, así cada tapa muestra su pedazo de la lámina.
 */
export function crearPrisma(
  celda: Rectangulo,
  altoPlato: number,
  { holgura, radio, altura }: { holgura: number; radio: number; altura: number },
): ExtrudeGeometry {
  const ancho = celda.ancho - 2 * holgura;
  const alto = celda.alto - 2 * holgura;
  const x = celda.x + holgura;
  const y = altoPlato - celda.y - celda.alto + holgura;
  const r = Math.min(radio, ancho / 2, alto / 2);

  const contorno = new Shape();
  contorno.moveTo(x + r, y);
  contorno.lineTo(x + ancho - r, y);
  contorno.quadraticCurveTo(x + ancho, y, x + ancho, y + r);
  contorno.lineTo(x + ancho, y + alto - r);
  contorno.quadraticCurveTo(x + ancho, y + alto, x + ancho - r, y + alto);
  contorno.lineTo(x + r, y + alto);
  contorno.quadraticCurveTo(x, y + alto, x, y + alto - r);
  contorno.lineTo(x, y + r);
  contorno.quadraticCurveTo(x, y, x + r, y);

  const prisma = new ExtrudeGeometry(contorno, {
    depth: altura,
    bevelEnabled: false,
    curveSegments: 6,
  });
  prisma.rotateX(-CUARTO);
  prisma.translate(-(celda.x + celda.ancho / 2), 0, altoPlato - celda.y - celda.alto / 2);
  return prisma;
}

/** Saca una malla de la escena y libera su memoria en la tarjeta gráfica. */
export function descartar(malla: MallaBloque): void {
  malla.removeFromParent();
  malla.geometry.dispose();
  for (const material of malla.material) material.dispose();
}
