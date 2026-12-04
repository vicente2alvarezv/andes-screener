import {
  BufferGeometry,
  Float32BufferAttribute,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  MeshDepthMaterial,
  MeshPhysicalMaterial,
  type Color,
  type IUniform,
} from "three";
import type { Rectangulo } from "@/lib/calculos/heatmap";
import { GLSL_CAMPO } from "./campo";

/** Lo que cambia de un bloque a otro, cuadro a cuadro. */
export interface EstadoBloque {
  x: number;
  z: number;
  ancho: number;
  fondo: number;
  altura: number;
  color: Color;
  /** Pedazo de la lámina de textos que le toca, como fracción del plato. */
  recorte: Rectangulo;
  /** 0 sin texto, 1 con texto. */
  tinta: number;
  /** Cuánto se enciende: al apretarlo o señalarlo. */
  brillo: number;
}

const MAXIMO = 320;
/** Dónde parte el bloque, escondido en el fondo de su cavidad. */
export const BASE_BLOQUE = -0.2;

/**
 * Cubo de cantos redondos que sirve para todos los bloques: cada vértice sabe en qué esquina vive y el
 * shader separa las esquinas según el tamaño del bloque. El canto queda igual de fino en uno grande que en
 * uno chico.
 */
function crearCubo(segmentos: number): BufferGeometry {
  const normales: number[] = [];
  const esquinas: number[] = [];
  const indices: number[] = [];
  const lado = 2 * segmentos + 2;
  const coordenada = (i: number) => {
    const t = i <= segmentos ? i / segmentos - 1 : (i - segmentos - 1) / segmentos;
    return { t: Math.tan((t * Math.PI) / 4), signo: i <= segmentos ? -1 : 1 };
  };
  // Ejes de cada cara (u × v apunta hacia afuera). La de abajo nunca se ve.
  const caras: [number, number, number, number][] = [
    [2, 0, 1, 1],
    [1, 2, 0, 1],
    [2, 1, 0, -1],
    [0, 1, 2, 1],
    [1, 0, 2, -1],
  ];
  for (const [u, v, w, signoW] of caras) {
    const inicio = normales.length / 3;
    for (let j = 0; j < lado; j++) {
      for (let i = 0; i < lado; i++) {
        const a = coordenada(i);
        const b = coordenada(j);
        const n = [0, 0, 0];
        const s = [0, 0, 0];
        n[u] = a.t;
        n[v] = b.t;
        n[w] = signoW;
        s[u] = a.signo;
        s[v] = b.signo;
        s[w] = signoW;
        const largo = Math.hypot(n[0]!, n[1]!, n[2]!);
        normales.push(n[0]! / largo, n[1]! / largo, n[2]! / largo);
        esquinas.push(s[0]!, s[1]!, s[2]!);
        if (i < lado - 1 && j < lado - 1) {
          const p = inicio + j * lado + i;
          indices.push(p, p + 1, p + lado, p + 1, p + lado + 1, p + lado);
        }
      }
    }
  }
  const cubo = new BufferGeometry();
  cubo.setAttribute("position", new Float32BufferAttribute(normales, 3));
  cubo.setAttribute("normal", new Float32BufferAttribute(normales, 3));
  cubo.setAttribute("esquina", new Float32BufferAttribute(esquinas, 3));
  cubo.setIndex(indices);
  return cubo;
}

const VERTICE_PARTES = /* glsl */ `
attribute vec3 esquina;
attribute vec4 lugar;
attribute float altura;
uniform float canto;
vec3 medio() { return vec3(lugar.z, altura - (${BASE_BLOQUE.toFixed(2)}), lugar.w) * 0.5; }
vec3 ubicar(vec3 n) {
  vec3 m = medio();
  float r = min(canto, min(m.x, min(m.y, m.z)) * 0.6);
  return vec3(lugar.x, altura - m.y, lugar.y) + esquina * (m - r) + n * r;
}
`;

export class Bloques {
  readonly malla: Mesh<InstancedBufferGeometry, MeshPhysicalMaterial>;
  private readonly lugar = new InstancedBufferAttribute(new Float32Array(MAXIMO * 4), 4);
  private readonly altura = new InstancedBufferAttribute(new Float32Array(MAXIMO), 1);
  private readonly tinte = new InstancedBufferAttribute(new Float32Array(MAXIMO * 3), 3);
  private readonly recorte = new InstancedBufferAttribute(new Float32Array(MAXIMO * 4), 4);
  private readonly extra = new InstancedBufferAttribute(new Float32Array(MAXIMO * 2), 2);
  private readonly canto: IUniform<number> = { value: 0.075 };

  constructor(uniformes: Record<string, IUniform>) {
    const cubo = crearCubo(4);
    const forma = new InstancedBufferGeometry();
    forma.index = cubo.index;
    for (const n of ["position", "normal", "esquina"]) {
      forma.setAttribute(n, cubo.getAttribute(n));
    }
    forma.setAttribute("lugar", this.lugar);
    forma.setAttribute("altura", this.altura);
    forma.setAttribute("tinte", this.tinte);
    forma.setAttribute("recorte", this.recorte);
    forma.setAttribute("extra", this.extra);
    forma.instanceCount = 0;

    const material = new MeshPhysicalMaterial({
      roughness: 0.36,
      metalness: 0,
      clearcoat: 1,
      clearcoatRoughness: 0.16,
      envMapIntensity: 1,
    });
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniformes, { canto: this.canto });
      shader.vertexShader = shader.vertexShader
        .replace(
          "#include <common>",
          `#include <common>
          ${VERTICE_PARTES}
          attribute vec3 tinte; attribute vec4 recorte; attribute vec2 extra;
          varying vec3 vLugar; varying vec3 vNormalPlato; varying vec3 vTinte;
          varying vec2 vTinta; varying vec2 vExtra; varying vec2 vTapa;`,
        )
        // Tapa apenas abombada: el reflejo se desliza por ella en vez de quedar plano.
        .replace(
          "#include <beginnormal_vertex>",
          "vec3 objectNormal = normalize(normal + esquina * vec3(0.07, 0.0, 0.07));",
        )
        .replace(
          "#include <begin_vertex>",
          `vec3 transformed = ubicar(normal);
          vLugar = transformed; vNormalPlato = normal; vTinte = tinte; vExtra = extra;
          vTapa = (transformed.xz - lugar.xy) / lugar.zw + 0.5;
          vTinta = recorte.xy + vTapa * recorte.zw;
          vTinta.y = 1.0 - vTinta.y;`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>
          ${GLSL_CAMPO}
          uniform sampler2D tapas; uniform sampler2D tapasSiguiente; uniform float avance;
          varying vec3 vLugar; varying vec3 vNormalPlato; varying vec3 vTinte;
          varying vec2 vTinta; varying vec2 vExtra; varying vec2 vTapa;`,
        )
        .replace(
          "#include <color_fragment>",
          `diffuseColor.rgb = vTinte * (1.0 + vExtra.y * 0.5);
          float enTapa = smoothstep(0.5, 0.9, vNormalPlato.y);
          vec2 tinta = mix(texture2D(tapas, vTinta).rg, texture2D(tapasSiguiente, vTinta).rg, avance)
            * vExtra.x * enTapa;
          // Más hondo el color hacia abajo, como resina teñida.
          diffuseColor.rgb *= mix(0.62, 1.0, smoothstep(-0.1, 0.9, vLugar.y) * 0.5 + enTapa * 0.5);`,
        )
        .replace(
          "#include <aomap_fragment>",
          `float cielo = cieloVisible(vLugar, normalize(vNormalPlato));
          reflectedLight.indirectDiffuse *= cielo;
          reflectedLight.indirectDiffuse += luzRebotada(vLugar, vNormalPlato) * diffuseColor.rgb * 0.22 * (1.0 - enTapa);
          reflectedLight.indirectSpecular *= cielo * cielo;
          reflectedLight.directDiffuse *= mix(0.6, 1.0, cielo);
          #ifdef USE_CLEARCOAT
            clearcoatSpecularIndirect *= cielo * cielo;
          #endif
          totalEmissiveRadiance += vTinte * (0.05 + vExtra.y * 0.25);`,
        )
        .replace(
          "#include <opaque_fragment>",
          `outgoingLight = mix(outgoingLight, vec3(0.98) + outgoingLight * 0.1, tinta.r);
          outgoingLight = mix(outgoingLight, vec3(0.012), tinta.g);
          #include <opaque_fragment>`,
        );
    };

    this.malla = new Mesh(forma, material);
    this.malla.frustumCulled = false;
    this.malla.castShadow = this.malla.receiveShadow = true;
    const sombra = new MeshDepthMaterial();
    sombra.onBeforeCompile = (shader) => {
      shader.uniforms.canto = this.canto;
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", `#include <common>\n${VERTICE_PARTES}`)
        .replace("#include <begin_vertex>", "vec3 transformed = ubicar(position);");
    };
    this.malla.customDepthMaterial = sombra;
  }

  /** Grosor del canto redondo, según qué tan grandes son los bloques. */
  set cantoRedondo(valor: number) {
    this.canto.value = valor;
  }

  poner(bloques: readonly EstadoBloque[]): void {
    const total = Math.min(MAXIMO, bloques.length);
    for (let i = 0; i < total; i++) {
      const b = bloques[i]!;
      const { x, y, ancho, alto } = b.recorte;
      this.lugar.setXYZW(i, b.x, b.z, b.ancho, b.fondo);
      this.altura.setX(i, b.altura);
      this.tinte.setXYZ(i, b.color.r, b.color.g, b.color.b);
      this.recorte.setXYZW(i, x, y, ancho, alto);
      this.extra.setXY(i, b.tinta, b.brillo);
    }
    for (const a of [this.lugar, this.altura, this.tinte, this.recorte, this.extra]) {
      a.needsUpdate = true;
    }
    this.malla.geometry.instanceCount = total;
  }

  liberar(): void {
    this.malla.geometry.dispose();
    this.malla.material.dispose();
    this.malla.customDepthMaterial?.dispose();
  }
}
