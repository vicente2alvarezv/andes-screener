import { CanvasTexture, RGFormat, type IUniform } from "three";
import { pintarPiso, pintarTapas, type Lamina } from "./pintor";

interface Hoja {
  tapas: CanvasTexture;
  piso: CanvasTexture;
  enUso: boolean;
}

const lienzo = () => {
  // Guarda cobertura de tinta, no colores: rojo es tinta blanca y verde, tinta oscura.
  const textura = new CanvasTexture(document.createElement("canvas"));
  textura.format = RGFormat;
  return textura;
};

/**
 * Los textos y colores del plato se pintan en hojas que se reutilizan. Al cambiar de periodo, o al mirar
 * desde otro lado, una hoja se funde en la siguiente: nada salta.
 */
export class Laminas {
  readonly uniformes: Record<string, IUniform> = {
    tapas: { value: null },
    tapasSiguiente: { value: null },
    piso: { value: null },
    pisoSiguiente: { value: null },
    avance: { value: 0 },
  };
  private readonly hojas: Hoja[] = [];
  private actual: Hoja | null = null;
  private entrante: { hoja: Hoja; inicio: number; duracion: number } | null = null;

  constructor(private readonly limites: { maximo: number; anisotropia: number }) {}

  /** Pinta una hoja y la deja puesta de inmediato. */
  poner(lamina: Lamina): void {
    this.terminar();
    if (this.actual) this.actual.enUso = false;
    this.actual = this.pintar(lamina);
    this.usar(this.actual);
  }

  private usar({ tapas, piso }: Hoja): void {
    const u = this.uniformes;
    u.tapas!.value = u.tapasSiguiente!.value = tapas;
    u.piso!.value = u.pisoSiguiente!.value = piso;
    u.avance!.value = 0;
  }

  /** Pinta una hoja y funde la actual en ella. */
  fundir(lamina: Lamina, ahora: number, duracion: number): void {
    this.terminar();
    const hoja = this.pintar(lamina);
    this.uniformes.tapasSiguiente!.value = hoja.tapas;
    this.uniformes.pisoSiguiente!.value = hoja.piso;
    this.entrante = { hoja, inicio: ahora, duracion };
  }

  /** Avanza el fundido. Devuelve `true` mientras no termina. */
  avanzar(ahora: number): boolean {
    if (!this.entrante) return false;
    const avance = (ahora - this.entrante.inicio) / this.entrante.duracion;
    this.uniformes.avance!.value = Math.min(1, Math.max(0, avance));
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
    this.usar(this.actual);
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
      lamina.celular ? 210 : 220,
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
    const lapiz = canvas.getContext("2d")!;
    lapiz.fillStyle = "#000";
    lapiz.fillRect(0, 0, ancho, alto);
    pintar(lapiz, escala, lamina);
    textura.needsUpdate = true;
  }
}
