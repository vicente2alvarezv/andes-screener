import { SECTOR_BREVE } from "@/config/relieve";
import type { Rectangulo } from "@/lib/calculos/heatmap";
import type { Sector } from "@/lib/relieve/disposicion";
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

/** Tinta blanca y tinta oscura (ver `Laminas`). */
const BLANCA = "#f00";
const OSCURA = "#0f0";

/** Todo lo que hace falta para pintar los textos y colores del plato vistos desde un lado. */
export interface Lamina {
  ancho: number;
  alto: number;
  sectores: readonly Sector[];
  torres: readonly (Torre & { pieza: PiezaEscena })[];
  mirada: Mirada;
  celular: boolean;
  /** Un píxel de pantalla con el zoom puesto: de cerca caben textos más chicos. */
  lectura: number;
  /** Canto redondo de los bloques: ahí no se escribe. */
  canto: number;
  /** Texto del botón de cada bloque, o `null` con el mercado completo. */
  verPieza: string | null;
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

const LETRA_BASE = 48;

/**
 * Siempre la misma letra, agrandada o achicada. Pedir un tamaño distinto por bloque obliga al navegador a
 * preparar la tipografía cientos de veces, y eso se nota como un tirón al girar.
 */
function escribir(
  lapiz: CanvasRenderingContext2D,
  texto: string,
  peso: number,
  tamano: number,
  familia: string,
  y: number,
): void {
  const fuente = `${peso} ${LETRA_BASE}px ${familia}`;
  lapiz.save();
  lapiz.translate(0, y);
  lapiz.scale(tamano / LETRA_BASE, tamano / LETRA_BASE);
  lapiz.font = fuente;
  lapiz.fillText(texto, 0, 0);
  lapiz.restore();
}

/** Deja libre el canto redondo: el de atrás se pierde de vista y cortaría las letras. */
function encoger(
  { x, y, ancho, alto }: Rectangulo,
  canto: number,
  deCostado: boolean,
  aire: number,
): Rectangulo {
  const [lados, fondo] = [canto * aire, canto * 0.85];
  const dx = deCostado ? fondo : lados;
  const dy = deCostado ? lados : fondo;
  return { x: x + dx, y: y + dy, ancho: ancho - 2 * dx, alto: alto - 2 * dy };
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
    if (linea.boton) {
      const ancho = (medir(linea.texto, linea.peso) + 1.5) * tamano;
      const altoBoton = tamano * 1.75;
      lapiz.fillStyle = BLANCA;
      lapiz.beginPath();
      lapiz.roundRect(-ancho / 2, y + alto - altoBoton, ancho, altoBoton, altoBoton / 2);
      lapiz.fill();
      lapiz.fillStyle = OSCURA;
      escribir(
        lapiz,
        linea.texto,
        linea.peso,
        tamano,
        familia,
        y + alto - altoBoton / 2 + tamano * 0.04,
      );
    } else {
      lapiz.fillStyle = BLANCA;
      escribir(lapiz, linea.texto, linea.peso, tamano, familia, y + alto / 2);
    }
    y += alto;
  }
  lapiz.restore();
}

/** Tapas de los bloques: color, nombre y cambio. */
export function pintarTapas(lapiz: CanvasRenderingContext2D, escala: number, lamina: Lamina): void {
  const { torres, mirada, celular, verPieza, medir } = lamina;
  const ampliado = celular ? 0.82 : verPieza ? 1.7 : 1.12;
  for (const torre of torres) {
    const { celda, pieza } = torre;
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

    // Primero en la parte que no tapa la torre de adelante y con aire a los lados; si no cabe, cede.
    const visible = parteVisible(torre, torres, mirada);
    for (const [parte, aire] of [
      [visible, 0.8],
      [visible, 0.15],
      [celda, 0.15],
    ] as const) {
      const deCostado = mirada.cuarto % 2 === 1;
      const lugar = encoger(parte, lamina.canto, deCostado, aire);
      const rotulo = ajustarRotulo(
        deCostado ? lugar.alto : lugar.ancho,
        deCostado ? lugar.ancho : lugar.alto,
        lineas,
        maximo,
        lamina.lectura,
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
  const { sectores, torres, mirada, celular, familia, medir } = lamina;
  lapiz.fillStyle = BLANCA;
  lapiz.textAlign = "left";
  lapiz.textBaseline = "middle";
  for (const sector of sectores) {
    const nombres = [sector.nombre, SECTOR_BREVE[sector.nombre]].filter((n) => n !== undefined);
    const ideal = Math.min((celular ? 10.5 : 13) * mirada.px, sector.franja * 0.56);
    const nombre = ubicarNombreSector(sector, nombres, ideal, torres, mirada, medir);
    if (!nombre) continue;
    lapiz.save();
    if (mirada.cuarto === 2) {
      // Mirado desde atrás, el frente del sector es su borde de atrás.
      const x = sector.x + sector.ancho - 0.03 - nombre.corrimiento;
      lapiz.translate(x * escala, (sector.y - 0.27) * escala);
      lapiz.rotate(Math.PI);
    } else {
      const bajada = sector.franja * 0.54;
      const y = sector.y + sector.alto - sector.franja + bajada;
      lapiz.translate((sector.x + 0.03 + nombre.corrimiento) * escala, y * escala);
    }
    escribir(lapiz, nombre.texto, 600, nombre.tamano * escala, familia, 0);
    lapiz.restore();
  }
}
