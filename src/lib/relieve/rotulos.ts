import type { Rectangulo } from "@/lib/calculos/heatmap";
import type { Sector } from "./disposicion";
import type { Cuarto } from "./giro";

/**
 * Dónde y a qué tamaño va cada texto del plato. Nada de esto dibuja: recibe las medidas y devuelve qué
 * escribir, así se puede probar sin navegador. `px` es cuánto mide un píxel de pantalla en el plato.
 */

/** Ancho de un texto a tamaño 1, según su peso tipográfico. */
export type Medir = (texto: string, peso: number) => number;

export interface LineaRotulo {
  texto: string;
  /** Versión corta, por si la completa quedaría ilegible. */
  corto?: string;
  /** Tamaño respecto del máximo del bloque. */
  escala: number;
  peso: 500 | 600;
  /** Se dibuja como botón: "Ver acción". */
  boton?: boolean;
}

export interface LineaAjustada {
  texto: string;
  peso: number;
  tamano: number;
  /** Alto que ocupa la línea, con su interlineado. */
  alto: number;
  boton: boolean;
}

export interface RotuloAjustado {
  lineas: LineaAjustada[];
  alto: number;
  /** El texto va de costado, en bloques altos y angostos. */
  girado: boolean;
}

/** Píxeles bajo los que un texto ya no se lee. */
const MINIMO_TEXTO = 7.2;
const MINIMO_BOTON = 8.5;
/** Con menos que esto conviene el nombre corto. */
const MINIMO_NOMBRE_COMPLETO = 10.8;

function ajustarLinea(
  linea: LineaRotulo,
  ancho: number,
  maximo: number,
  px: number,
  medir: Medir,
): LineaAjustada {
  const boton = linea.boton ?? false;
  const largo = (t: string) => medir(t, linea.peso) + (boton ? 1.5 : 0);
  const apretado = ancho / largo(linea.texto) < MINIMO_NOMBRE_COMPLETO * px;
  const texto = linea.corto && apretado ? linea.corto : linea.texto;
  const tamano = Math.min(ancho / largo(texto), maximo * linea.escala);
  return { texto, peso: linea.peso, boton, tamano, alto: tamano * (boton ? 2.25 : 1.14) };
}

/** Al tamaño más grande que quepa. Si no caben todas las líneas, suelta las últimas. */
function ajustarEn(
  ancho: number,
  alto: number,
  lineas: readonly LineaRotulo[],
  maximo: number,
  px: number,
  medir: Medir,
): Omit<RotuloAjustado, "girado"> | null {
  const anchoUtil = ancho - Math.min(7 * px, ancho * 0.09);
  const altoUtil = alto - Math.min(4 * px, alto * 0.08);
  for (let n = lineas.length; n > 0; n--) {
    const ajustadas = lineas.slice(0, n).map((l) => ajustarLinea(l, anchoUtil, maximo, px, medir));
    const total = ajustadas.reduce((suma, l) => suma + l.alto, 0);
    const e = Math.min(1, altoUtil / total);
    if (ajustadas.every((l) => l.tamano * e >= (l.boton ? MINIMO_BOTON : MINIMO_TEXTO) * px)) {
      return {
        lineas: ajustadas.map((l) => ({ ...l, tamano: l.tamano * e, alto: l.alto * e })),
        alto: total * e,
      };
    }
  }
  return null;
}

/** Rótulo de un bloque que se ve de `ancho` × `alto`; `null` si ni el nombre corto se leería. */
export function ajustarRotulo(
  ancho: number,
  alto: number,
  lineas: readonly LineaRotulo[],
  maximo: number,
  px: number,
  medir: Medir,
): RotuloAjustado | null {
  const angosto = alto > ancho * 1.75 && ancho < 60 * px;
  if (!angosto) {
    const derecho = ajustarEn(ancho, alto, lineas, maximo, px, medir);
    if (derecho) return { ...derecho, girado: false };
    if (alto <= ancho * 0.95) return null;
  }
  const deCostado = ajustarEn(alto, ancho, lineas, maximo, px, medir);
  return deCostado && { ...deCostado, girado: true };
}

/** Límites de un rectángulo del plato para quien lo mira desde un cuarto de vuelta. */
export function lados(r: Rectangulo, cuarto: Cuarto) {
  const x2 = r.x + r.ancho;
  const y2 = r.y + r.alto;
  switch (cuarto) {
    case 0:
      return { izquierda: r.x, derecha: x2, fondo: r.y, frente: y2 };
    case 1:
      return { izquierda: -y2, derecha: -r.y, fondo: r.x, frente: x2 };
    case 2:
      return { izquierda: -x2, derecha: -r.x, fondo: -y2, frente: -r.y };
    case 3:
      return { izquierda: r.y, derecha: y2, fondo: -x2, frente: -r.x };
  }
}

export interface Torre {
  celda: Rectangulo;
  altura: number;
}

/** Desde dónde se mira: el lado, la tangente de la inclinación y el tamaño de un píxel. */
export interface Mirada {
  cuarto: Cuarto;
  tangente: number;
  px: number;
}

/** Si una torre más alta tapa el frente de este bloque, la parte de su tapa que sí se ve. */
export function parteVisible(
  torre: Torre,
  todas: readonly Torre[],
  { cuarto, tangente }: Mirada,
): Rectangulo {
  const { celda, altura } = torre;
  const yo = lados(celda, cuarto);
  let tapado = 0;
  for (const otra of todas) {
    if (otra === torre) continue;
    const ella = lados(otra.celda, cuarto);
    const comparten =
      Math.min(yo.derecha, ella.derecha) - Math.max(yo.izquierda, ella.izquierda) >
      (yo.derecha - yo.izquierda) * 0.2;
    if (ella.fondo > yo.frente - 0.05 && comparten) {
      tapado = Math.max(tapado, (otra.altura - altura) * tangente - (ella.fondo - yo.frente));
    }
  }
  if (tapado < 0.02) return celda;
  const t = Math.min(tapado, (yo.frente - yo.fondo) * 0.55);
  const { x, y, ancho, alto } = celda;
  switch (cuarto) {
    case 0:
      return { x, y, ancho, alto: alto - t };
    case 1:
      return { x, y, ancho: ancho - t, alto };
    case 2:
      return { x, y: y + t, ancho, alto: alto - t };
    case 3:
      return { x: x + t, y, ancho: ancho - t, alto };
  }
}

export interface NombreSector {
  texto: string;
  tamano: number;
  /** Cuánto se corre hacia la derecha para que no lo tape una torre. */
  corrimiento: number;
}

/**
 * El nombre del sector va en la franja que queda delante de él. Prueba el nombre completo y el breve, y
 * los corre por la franja hasta donde menos los tapen las torres de adelante.
 */
export function ubicarNombreSector(
  sector: Sector,
  nombres: readonly string[],
  ideal: number,
  torres: readonly Torre[],
  { cuarto, tangente, px }: Mirada,
  medir: Medir,
): NombreSector | null {
  const yo = lados(sector, cuarto);
  const deFrente = cuarto === 0 || cuarto === 2;
  let mejor: (NombreSector & { costo: number }) | null = null;

  nombres.forEach((texto, preferencia) => {
    const tamano = Math.min(ideal, (sector.ancho - 0.05) / medir(texto, 600));
    if (tamano < 6.8 * px) return;
    const largo = medir(texto, 600) * tamano;
    const y = yo.frente - (cuarto === 0 ? sector.franja : 0) + 0.2 + tamano / 2;

    const tapadoEn = (corrimiento: number) => {
      const inicio = yo.izquierda + corrimiento;
      let tapado = 0;
      for (const { celda, altura } of torres) {
        const ella = lados(celda, cuarto);
        if (ella.fondo > y - 0.05 && ella.izquierda < inicio + largo && ella.derecha > inicio) {
          tapado = Math.max(tapado, altura * tangente - (ella.fondo - y));
        }
      }
      return tapado;
    };

    for (let d = 0; d === 0 || d <= sector.ancho - largo - 0.03; d += 0.12) {
      const costo =
        (deFrente ? tapadoEn(d) : 0) +
        d * 0.015 +
        preferencia * 0.06 +
        Math.max(0, 9 * px - tamano) * 6;
      if (!mejor || costo < mejor.costo - 1e-6) mejor = { texto, tamano, corrimiento: d, costo };
    }
  });
  return mejor;
}
