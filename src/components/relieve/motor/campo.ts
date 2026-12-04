import {
  ClampToEdgeWrapping,
  DataTexture,
  DataUtils,
  HalfFloatType,
  LinearFilter,
  RGBAFormat,
  Vector2,
  type IUniform,
} from "three";

/** Un bloque visto desde arriba, en coordenadas de la escena, con su color lineal. */
export interface Huella {
  x: number;
  z: number;
  ancho: number;
  fondo: number;
  altura: number;
  r: number;
  g: number;
  b: number;
}

const LADO = 176;
const MARGEN = 0.9;
/** Altura con que se considera el vacío alrededor del plato. */
const VACIO = -0.9;

/**
 * Cuánto cielo ve cada punto del plato y qué color le rebota de sus vecinos. Como todo es un relieve visto
 * desde arriba, basta un mapa de alturas difuminado: da sombras de contacto y luz rebotada sin trazar rayos,
 * y sirve desde cualquier ángulo mientras el plato gira.
 */
export class Campo {
  readonly uniformes: Record<string, IUniform> = {
    campo: { value: null },
    rebote: { value: null },
    ladoCampo: { value: new Vector2(1, 1) },
  };
  private readonly alturas = this.textura();
  private readonly colores = this.textura();
  private readonly aux = new Float32Array(LADO * LADO);

  constructor() {
    this.uniformes.campo!.value = this.alturas;
    this.uniformes.rebote!.value = this.colores;
  }

  private textura(): DataTexture {
    const t = new DataTexture(
      new Uint16Array(LADO * LADO * 4),
      LADO,
      LADO,
      RGBAFormat,
      HalfFloatType,
    );
    t.minFilter = t.magFilter = LinearFilter;
    t.wrapS = t.wrapT = ClampToEdgeWrapping;
    return t;
  }

  actualizar(plato: { ancho: number; alto: number }, huellas: Iterable<Huella>): void {
    const ancho = plato.ancho + 2 * MARGEN;
    const alto = plato.alto + 2 * MARGEN;
    (this.uniformes.ladoCampo!.value as Vector2).set(ancho, alto);
    const px = LADO / ancho;
    const pz = LADO / alto;
    const capa = () => new Float32Array(LADO * LADO);
    const h = capa().fill(VACIO);
    const [r, g, b] = [capa(), capa(), capa()];
    const pintar = (x0: number, z0: number, x1: number, z1: number, poner: (i: number) => void) => {
      const [c0, c1] = [(x0 + ancho / 2) * px, (x1 + ancho / 2) * px].map(Math.round);
      const [f0, f1] = [(z0 + alto / 2) * pz, (z1 + alto / 2) * pz].map(Math.round);
      for (let f = Math.max(0, f0!); f < Math.min(LADO, f1!); f++) {
        for (let c = Math.max(0, c0!); c < Math.min(LADO, c1!); c++) poner(f * LADO + c);
      }
    };
    pintar(-plato.ancho / 2, -plato.alto / 2, plato.ancho / 2, plato.alto / 2, (i) => {
      h[i] = 0;
    });
    for (const p of huellas) {
      pintar(p.x - p.ancho / 2, p.z - p.fondo / 2, p.x + p.ancho / 2, p.z + p.fondo / 2, (i) => {
        h[i] = p.altura;
        const peso = Math.min(1, 0.25 + p.altura);
        r[i] = p.r * peso;
        g[i] = p.g * peso;
        b[i] = p.b * peso;
      });
    }
    const cerca = this.difuminar(h.slice(), Math.round(0.14 * px));
    const lejos = this.difuminar(h.slice(), Math.round(0.5 * px));
    for (const c of [r, g, b]) this.difuminar(c, Math.round(0.3 * px));

    const datosA = this.alturas.image.data as unknown as Uint16Array;
    const datosC = this.colores.image.data as unknown as Uint16Array;
    const medio = DataUtils.toHalfFloat;
    for (let i = 0; i < LADO * LADO; i++) {
      datosA[i * 4] = medio(h[i]!);
      datosA[i * 4 + 1] = medio(cerca[i]!);
      datosA[i * 4 + 2] = medio(lejos[i]!);
      datosC[i * 4] = medio(r[i]!);
      datosC[i * 4 + 1] = medio(g[i]!);
      datosC[i * 4 + 2] = medio(b[i]!);
    }
    this.alturas.needsUpdate = this.colores.needsUpdate = true;
  }

  /** Tres pasadas de promedio móvil: casi una campana de Gauss, sin importar el radio. */
  private difuminar(capa: Float32Array, radio: number): Float32Array {
    const r = Math.max(1, radio);
    const lado = 2 * r + 1;
    const pasar = (origen: Float32Array, destino: Float32Array, paso: number, salto: number) => {
      for (let linea = 0; linea < LADO; linea++) {
        const base = linea * salto;
        const en = (i: number) => origen[base + Math.max(0, Math.min(LADO - 1, i)) * paso]!;
        let suma = 0;
        for (let i = -r; i <= r; i++) suma += en(i);
        for (let i = 0; i < LADO; i++) {
          destino[base + i * paso] = suma / lado;
          suma += en(i + r + 1) - en(i - r);
        }
      }
    };
    for (let vez = 0; vez < 3; vez++) {
      pasar(capa, this.aux, 1, LADO);
      pasar(this.aux, capa, LADO, 1);
    }
    return capa;
  }

  liberar(): void {
    this.alturas.dispose();
    this.colores.dispose();
  }
}

/** Funciones para los materiales: `lugar` y `normal` van en coordenadas del plato. */
export const GLSL_CAMPO = /* glsl */ `
uniform sampler2D campo;
uniform sampler2D rebote;
uniform vec2 ladoCampo;
float cieloVisible(vec3 lugar, vec3 normal) {
  vec2 a = (lugar.xz + normal.xz * 0.12) / ladoCampo + 0.5;
  vec2 b = (lugar.xz + normal.xz * 0.42) / ladoCampo + 0.5;
  float cerca = texture2D(campo, a).g - lugar.y;
  float lejos = texture2D(campo, b).b - lugar.y;
  float tapado = clamp(cerca * 1.5, 0.0, 1.0) * 0.5 + clamp(lejos * 1.15, 0.0, 1.0) * 0.5;
  return 1.0 - 0.94 * tapado;
}
vec3 luzRebotada(vec3 lugar, vec3 normal) {
  vec3 color = texture2D(rebote, (lugar.xz + normal.xz * 0.3) / ladoCampo + 0.5).rgb;
  return color * exp(-max(0.0, lugar.y) * 1.2);
}
`;
