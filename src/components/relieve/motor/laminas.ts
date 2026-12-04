import { CanvasTexture, SRGBColorSpace, type Texture } from "three";
import type { Fundido } from "./maqueta";
import { pintarPiso, pintarTapas, type Lamina } from "./pintor";

interface Hoja {
  tapas: CanvasTexture;
  piso: CanvasTexture;
  enUso: boolean;
}

const lienzo = () => {
  const textura = new CanvasTexture(document.createElement("canvas"));
  textura.colorSpace = SRGBColorSpace;
  return textura;
};

/**
 * Los textos y colores del plato se pintan en hojas que se reutilizan. Al cambiar de periodo, o al mirar
 * desde otro lado, una hoja se funde en la siguiente: nada salta.
 */
export class Laminas {
  readonly tapas: Fundido = { siguiente: { value: null }, avance: { value: 0 } };
  readonly piso: Fundido = { siguiente: { value: null }, avance: this.tapas.avance };
  private readonly hojas: Hoja[] = [];
  private actual: Hoja | null = null;
  private entrante: { hoja: Hoja; inicio: number; duracion: number } | null = null;

  constructor(
    private readonly limites: { maximo: number; anisotropia: number },
    /** Avisa que los bloques deben usar la hoja nueva. */
    private readonly alCambiar: (tapas: Texture, piso: Texture) => void,
  ) {}

  get texturas(): { tapas: Texture; piso: Texture } | null {
    return this.actual;
  }

  /** Pinta una hoja y la deja puesta de inmediato. Devuelve la anterior, que aún usan los que salen. */
  poner(lamina: Lamina): { liberarAnterior: () => void } {
    this.terminar();
    const anterior = this.actual;
    this.actual = this.pintar(lamina);
    return {
      liberarAnterior: () => {
        if (anterior) anterior.enUso = false;
      },
    };
  }

  /** Pinta una hoja y funde la actual en ella. */
  fundir(lamina: Lamina, ahora: number, duracion: number): void {
    this.terminar();
    const hoja = this.pintar(lamina);
    this.tapas.siguiente.value = hoja.tapas;
    this.piso.siguiente.value = hoja.piso;
    this.entrante = { hoja, inicio: ahora, duracion };
  }

  /** Avanza el fundido. Devuelve `true` mientras no termina. */
  avanzar(ahora: number): boolean {
    if (!this.entrante) return false;
    const avance = (ahora - this.entrante.inicio) / this.entrante.duracion;
    this.tapas.avance.value = Math.min(1, Math.max(0, avance));
    if (avance >= 1) this.terminar();
    return true;
  }

  liberar(): void {
    for (const hoja of this.hojas) {
      hoja.tapas.dispose();
      hoja.piso.dispose();
    }
  }

  private terminar(): void {
    if (!this.entrante) return;
    if (this.actual) this.actual.enUso = false;
    this.actual = this.entrante.hoja;
    this.entrante = null;
    this.tapas.avance.value = 0;
    this.alCambiar(this.actual.tapas, this.actual.piso);
  }

  private pintar(lamina: Lamina): Hoja {
    let hoja = this.hojas.find((h) => !h.enUso);
    if (!hoja) {
      hoja = { tapas: lienzo(), piso: lienzo(), enUso: true };
      this.hojas.push(hoja);
    }
    hoja.enUso = true;
    // Píxeles por unidad del plato: de sobra para leer de cerca, sin pasar el límite de la tarjeta.
    const escala = Math.min(
      lamina.celular ? 165 : 220,
      Math.min(this.limites.maximo, 4096) / Math.max(lamina.ancho, lamina.alto),
    );
    this.preparar(hoja.tapas, lamina, escala, pintarTapas);
    this.preparar(hoja.piso, lamina, escala * 0.7, pintarPiso);
    return hoja;
  }

  private preparar(
    textura: CanvasTexture,
    lamina: Lamina,
    escala: number,
    pintar: typeof pintarTapas,
  ): void {
    const canvas = textura.image as HTMLCanvasElement;
    const ancho = Math.round(lamina.ancho * escala);
    const alto = Math.round(lamina.alto * escala);
    if (canvas.width !== ancho || canvas.height !== alto) {
      // Cambiar el tamaño obliga a crear la textura de nuevo en la tarjeta gráfica.
      textura.dispose();
      canvas.width = ancho;
      canvas.height = alto;
      textura.anisotropy = this.limites.anisotropia;
    }
    textura.repeat.set(1 / lamina.ancho, 1 / lamina.alto);
    const lapiz = canvas.getContext("2d")!;
    lapiz.fillStyle = lamina.tema.base;
    lapiz.fillRect(0, 0, ancho, alto);
    pintar(lapiz, escala, lamina);
    textura.needsUpdate = true;
  }
}
