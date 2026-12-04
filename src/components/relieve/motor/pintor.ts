import { SECTOR_BREVE } from "@/config/relieve";
import type { Rectangulo } from "@/lib/calculos/heatmap";
import type { Sector } from "@/lib/relieve/disposicion";
import { colorBloque } from "@/lib/relieve/escala";
import type { PiezaEscena } from "@/lib/relieve/escena";
import { CUARTO } from "@/lib/relieve/giro";
import {
  ajustarRotulo,
  parteVisible,
  ubicarNombreSector,
  type LineaRotulo,
  type Medir,
  type Mirada,
  type RotuloAjustado,
  type Torre,
} from "@/lib/relieve/rotulos";

/** Colores del plato que dependen del tema. */
export interface Tema {
  base: string;
  canto: string;
  texto: string;
  sombra: number;
}

/** Todo lo que hace falta para pintar los textos y colores del plato vistos desde un lado. */
export interface Lamina {
  ancho: number;
  alto: number;
  sectores: readonly Sector[];
  torres: readonly (Torre & { pieza: PiezaEscena })[];
  mirada: Mirada;
  celular: boolean;
  /** Texto del botón de cada bloque, o `null` con el mercado completo. */
  verPieza: string | null;
  tema: Tema;
  familia: string;
  medir: Medir;
}

/** Con más bloques que esto, el botón "Ver acción" ya no cabe bien. */
const MAXIMO_CON_BOTON = 13;

/** Mide textos con la tipografía del sitio y recuerda lo medido. */
export function crearMedidor(familia: string): Medir {
  const lapiz = document.createElement("canvas").getContext("2d")!;
  const anchos = new Map<string, number>();
  return (texto, peso) => {
    const clave = `${peso} ${texto}`;
    let ancho = anchos.get(clave);
    if (ancho === undefined) {
      lapiz.font = `${peso} 100px ${familia}`;
      ancho = lapiz.measureText(texto).width / 100;
      anchos.set(clave, ancho);
    }
    return ancho;
  };
}

function escribirRotulo(
  lapiz: CanvasRenderingContext2D,
  escala: number,
  lugar: Rectangulo,
  rotulo: RotuloAjustado,
  { mirada, familia, medir }: Lamina,
): void {
  lapiz.save();
  lapiz.translate((lugar.x + lugar.ancho / 2) * escala, (lugar.y + lugar.alto / 2) * escala);
  // Siempre de frente a quien mira, desde el lado que sea.
  lapiz.rotate(-(mirada.cuarto + (rotulo.girado ? 1 : 0)) * CUARTO);
  lapiz.textAlign = "center";
  lapiz.textBaseline = "middle";
  let y = (-rotulo.alto / 2) * escala;
  for (const linea of rotulo.lineas) {
    const tamano = linea.tamano * escala;
    const alto = linea.alto * escala;
    lapiz.font = `${linea.peso} ${tamano}px ${familia}`;
    if (linea.boton) {
      const ancho = (medir(linea.texto, linea.peso) + 1.5) * tamano;
      const altoBoton = tamano * 1.75;
      lapiz.fillStyle = "rgb(255 255 255 / 0.94)";
      lapiz.beginPath();
      lapiz.roundRect(-ancho / 2, y + alto - altoBoton, ancho, altoBoton, altoBoton / 2);
      lapiz.fill();
      lapiz.fillStyle = "#14171a";
      lapiz.fillText(linea.texto, 0, y + alto - altoBoton / 2 + tamano * 0.04);
    } else {
      lapiz.fillStyle = "#fff";
      lapiz.fillText(linea.texto, 0, y + alto / 2);
    }
    y += alto;
  }
  lapiz.restore();
}

/** Tapas de los bloques: color, nombre y cambio. */
export function pintarTapas(lapiz: CanvasRenderingContext2D, escala: number, lamina: Lamina): void {
  const { torres, mirada, celular, verPieza, medir } = lamina;
  const ampliado = celular ? 1 : verPieza ? 2.4 : 1.6;
  for (const torre of torres) {
    const { celda, pieza } = torre;
    lapiz.fillStyle = `rgb(${colorBloque(pieza.proporcion).join(" ")})`;
    lapiz.fillRect(
      (celda.x - 0.01) * escala,
      (celda.y - 0.01) * escala,
      (celda.ancho + 0.02) * escala,
      (celda.alto + 0.02) * escala,
    );

    const lineas: LineaRotulo[] = [
      { texto: pieza.nombre, corto: pieza.breve ?? undefined, escala: 1, peso: 600 },
      { texto: pieza.cambio, escala: verPieza ? 1 : 0.84, peso: 500 },
    ];
    if (verPieza && torres.length <= MAXIMO_CON_BOTON) {
      lineas.push({ texto: verPieza, escala: 0.5, peso: 600, boton: true });
    }
    const maximo = verPieza
      ? Math.min(27 * mirada.px * ampliado, Math.sqrt(celda.ancho * celda.alto) * 0.2)
      : 24 * mirada.px * ampliado;

    // Primero en la parte que no tapa la torre de adelante; si ahí no cabe, en toda la tapa.
    for (const lugar of [parteVisible(torre, torres, mirada), celda]) {
      const deCostado = mirada.cuarto % 2 === 1;
      const rotulo = ajustarRotulo(
        deCostado ? lugar.alto : lugar.ancho,
        deCostado ? lugar.ancho : lugar.alto,
        lineas,
        maximo,
        mirada.px,
        medir,
      );
      if (!rotulo) continue;
      escribirRotulo(lapiz, escala, lugar, rotulo, lamina);
      break;
    }
  }
}

/** Piso del plato: el nombre de cada sector, en la franja que queda delante de él. */
export function pintarPiso(lapiz: CanvasRenderingContext2D, escala: number, lamina: Lamina): void {
  const { sectores, torres, mirada, celular, tema, familia, medir } = lamina;
  lapiz.fillStyle = tema.texto;
  lapiz.textAlign = "left";
  lapiz.textBaseline = "middle";
  for (const sector of sectores) {
    const nombres = [sector.nombre, SECTOR_BREVE[sector.nombre]].filter((n) => n !== undefined);
    const ideal = (celular ? 11 : 15) * mirada.px;
    const nombre = ubicarNombreSector(sector, nombres, ideal, torres, mirada, medir);
    if (!nombre) continue;
    lapiz.save();
    lapiz.font = `600 ${nombre.tamano * escala}px ${familia}`;
    if (mirada.cuarto === 2) {
      // Mirado desde atrás, el frente del sector es su borde de atrás.
      const x = sector.x + sector.ancho - 0.03 - nombre.corrimiento;
      lapiz.translate(x * escala, (sector.y - 0.18) * escala);
      lapiz.rotate(Math.PI);
    } else {
      const bajada = mirada.cuarto === 0 ? 0.17 : sector.franja / 2;
      const y = sector.y + sector.alto - sector.franja + bajada;
      lapiz.translate((sector.x + 0.03 + nombre.corrimiento) * escala, y * escala);
    }
    lapiz.fillText(nombre.texto, 0, 0);
    lapiz.restore();
  }
}
