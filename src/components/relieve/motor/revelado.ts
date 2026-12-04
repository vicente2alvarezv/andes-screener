import {
  CustomBlending,
  HalfFloatType,
  NoBlending,
  OneFactor,
  ShaderMaterial,
  UnsignedByteType,
  WebGLRenderTarget,
  ZeroFactor,
  type Camera,
  type Scene,
  type WebGLRenderer,
} from "three";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";

const VERTICE =
  "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";

/**
 * Revela cada cuadro como una foto: luz de rango alto, curva de película y grano fino. Cuando el plato se
 * queda quieto, promedia muchas tomas con la luz y el encuadre movidos una pizca: los bordes quedan lisos y
 * las sombras, suaves como las de una lámpara grande.
 */
export class Revelado {
  private readonly toma: WebGLRenderTarget;
  private readonly suma: WebGLRenderTarget;
  /** Promediar tomas necesita color de rango alto; casi todos los equipos lo tienen. */
  readonly promedia: boolean;
  private readonly mezclar = new FullScreenQuad(
    new ShaderMaterial({
      uniforms: { imagen: { value: null }, peso: { value: 1 } },
      vertexShader: VERTICE,
      fragmentShader:
        "uniform sampler2D imagen; uniform float peso; varying vec2 vUv; void main() { gl_FragColor = texture2D(imagen, vUv); }",
      blending: NoBlending,
      depthTest: false,
      depthWrite: false,
    }),
  );
  private readonly pesar = new ShaderMaterial({
    uniforms: { imagen: { value: null }, peso: { value: 1 } },
    vertexShader: VERTICE,
    // El peso viaja en un segundo factor: el alfa de la imagen se promedia igual que su color.
    fragmentShader:
      "uniform sampler2D imagen; uniform float peso; varying vec2 vUv; void main() { gl_FragColor = texture2D(imagen, vUv) * peso; }",
    blending: CustomBlending,
    blendSrc: OneFactor,
    blendDst: OneFactor,
    blendSrcAlpha: OneFactor,
    blendDstAlpha: OneFactor,
    depthTest: false,
    depthWrite: false,
  });
  private readonly revelar = new FullScreenQuad(
    new ShaderMaterial({
      uniforms: { imagen: { value: null }, tomas: { value: 1 } },
      vertexShader: VERTICE,
      fragmentShader: /* glsl */ `
        uniform sampler2D imagen; uniform float tomas; varying vec2 vUv;
        vec3 pelicula(vec3 c) {
          // Curva neutra de Khronos: comprime los brillos sin ensuciar los colores.
          float x = min(c.r, min(c.g, c.b));
          float o = x < 0.08 ? x - 6.25 * x * x : 0.04;
          c -= o;
          float p = max(c.r, max(c.g, c.b));
          const float s = 0.76;
          if (p < s) return c;
          float d = 1.0 - s;
          float q = 1.0 - d * d / (p + d - s);
          c *= q / p;
          return mix(c, vec3(q), 1.0 - 1.0 / (0.15 * (p - q) + 1.0));
        }
        float azar(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
        void main() {
          vec4 t = texture2D(imagen, vUv) / tomas;
          vec3 c = pelicula(t.rgb / max(t.a, 0.0001));
          c = mix(c * 12.92, 1.055 * pow(max(c, 0.0), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
          c += (azar(gl_FragCoord.xy) - 0.5) / 255.0;
          gl_FragColor = vec4(c * t.a, t.a);
        }`,
      blending: CustomBlending,
      blendSrc: OneFactor,
      blendDst: ZeroFactor,
      blendSrcAlpha: OneFactor,
      blendDstAlpha: ZeroFactor,
      depthTest: false,
      depthWrite: false,
    }),
  );

  constructor(private readonly render: WebGLRenderer) {
    const { extensions } = render;
    this.promedia =
      extensions.has("EXT_color_buffer_float") || extensions.has("EXT_color_buffer_half_float");
    const type = this.promedia ? HalfFloatType : UnsignedByteType;
    this.toma = new WebGLRenderTarget(1, 1, { type, samples: 4 });
    this.suma = new WebGLRenderTarget(1, 1, { type, depthBuffer: false });
  }

  medir(ancho: number, alto: number): void {
    this.toma.setSize(ancho, alto);
    this.suma.setSize(ancho, alto);
  }

  /** Dibuja un cuadro. `tomas` es 0 en movimiento; quieto, cuántas van contando esta. */
  cuadro(escena: Scene, camara: Camera, tomas: number): void {
    const { render } = this;
    render.setRenderTarget(this.toma);
    render.clear();
    render.render(escena, camara);

    let imagen = this.toma.texture;
    if (tomas > 0) {
      const suma = tomas === 1 ? (this.mezclar.material as ShaderMaterial) : this.pesar;
      suma.uniforms.imagen!.value = this.toma.texture;
      const anterior = this.mezclar.material;
      this.mezclar.material = suma;
      render.autoClear = false;
      render.setRenderTarget(this.suma);
      this.mezclar.render(render);
      render.autoClear = true;
      this.mezclar.material = anterior;
      imagen = this.suma.texture;
    }
    const material = this.revelar.material as ShaderMaterial;
    material.uniforms.imagen!.value = imagen;
    material.uniforms.tomas!.value = Math.max(1, tomas);
    render.setRenderTarget(null);
    this.revelar.render(render);
  }

  liberar(): void {
    this.toma.dispose();
    this.suma.dispose();
    this.pesar.dispose();
    for (const q of [this.mezclar, this.revelar]) {
      (q.material as ShaderMaterial).dispose();
      q.dispose();
    }
  }
}
