import { hierarchy, treemap, treemapSquarify } from "d3-hierarchy";
import type { Rectangulo } from "@/lib/calculos/heatmap";
import { limitar } from "./giro";

/**
 * Qué bloques van sobre el plato y dónde. Las medidas están en unidades de la escena (el plato mide
 * entre 8 y 15 de ancho) y `y` crece hacia quien mira.
 */
const BORDE = { amplio: 0.34, justo: 0.24 };
/** Margen de atrás: ahí va el nombre del sector cuando el plato se mira desde el otro lado. */
const FONDO = 0.5;
/** Franja libre delante de cada sector, para su nombre. */
const FRANJA = 0.56;
const SEPARACION = { amplio: 0.24, justo: 0.16 };

export interface EntradaPlato {
  id: string;
  grupo: string;
  peso: number;
}

export interface Celda extends Rectangulo {
  id: string;
  grupo: string;
}

export interface Sector extends Rectangulo {
  nombre: string;
  franja: number;
}

export interface Disposicion {
  celdas: Celda[];
  /** Vacío cuando el plato muestra un solo sector. */
  sectores: Sector[];
}

/** Comprime los tamaños para que las empresas chicas también se vean y se puedan tocar. */
const area = (peso: number) => Math.pow(peso, 0.6);

interface Nodo {
  nombre: string;
  grupo: string;
  area?: number;
  hijos?: Nodo[];
}

function repartir(hijos: Nodo[], ancho: number, alto: number, separacion: number) {
  const raiz = hierarchy<Nodo>({ nombre: "", grupo: "", hijos }, (n) => n.hijos)
    .sum((n) => n.area ?? 0)
    .sort((a, b) => (b.value ?? 0) - (a.value ?? 0));
  return treemap<Nodo>()
    .tile(treemapSquarify.ratio(1))
    .size([ancho, alto])
    .paddingInner((n) => (n.depth === 0 ? separacion : 0))
    .paddingBottom((n) => (n.depth === 1 ? Math.min(FRANJA, (n.y1 - n.y0) * 0.3) : 0))(raiz);
}

type Esquinas = { x0: number; y0: number; x1: number; y1: number };

const rectangulo = (n: Esquinas, dx: number, dy: number): Rectangulo => ({
  x: n.x0 + dx,
  y: n.y0 + dy,
  ancho: n.x1 - n.x0,
  alto: n.y1 - n.y0,
});

/** Reparte las piezas en el plato: por sector o, con `soloGrupo`, un único sector a pantalla completa. */
export function disponer(
  piezas: readonly EntradaPlato[],
  ancho: number,
  alto: number,
  soloGrupo: string | null = null,
  celular = false,
): Disposicion {
  // En celular cada milímetro es para los bloques.
  const borde = celular ? BORDE.justo : BORDE.amplio;
  const separacion = celular ? SEPARACION.justo : SEPARACION.amplio;
  const hoja = (p: EntradaPlato): Nodo => ({ nombre: p.id, grupo: p.grupo, area: area(p.peso) });

  if (soloGrupo !== null) {
    const hojas = piezas.filter((p) => p.grupo === soloGrupo).map(hoja);
    const raiz = repartir(hojas, ancho - 2 * borde, alto - 2 * borde, 0);
    const celdas = raiz.leaves().map((n) => ({
      ...rectangulo(n, borde, borde),
      id: n.data.nombre,
      grupo: n.data.grupo,
    }));
    return { celdas, sectores: [] };
  }

  const grupos = [...new Set(piezas.map((p) => p.grupo))].map((grupo) => ({
    nombre: grupo,
    grupo,
    hijos: piezas.filter((p) => p.grupo === grupo).map(hoja),
  }));
  const raiz = repartir(grupos, ancho - 2 * borde, alto - FONDO - borde / 2, separacion);
  return {
    celdas: raiz.leaves().map((n) => ({
      ...rectangulo(n, borde, FONDO),
      id: n.data.nombre,
      grupo: n.data.grupo,
    })),
    sectores: (raiz.children ?? []).map((n) => ({
      ...rectangulo(n, borde, FONDO),
      nombre: n.data.nombre,
      franja: Math.min(FRANJA, (n.y1 - n.y0) * 0.3),
    })),
  };
}

/** Medidas del plato para el espacio libre de pantalla (px): en celular, casi cuadrado. */
export function medidasPlato(
  zona: { ancho: number; alto: number },
  inclinacion: number,
  celular: boolean,
): { ancho: number; alto: number } {
  // Visto inclinado, el fondo del plato se acorta: se compensa para que llene la zona.
  const acortado = Math.cos(inclinacion);
  if (celular) {
    const ancho = limitar(zona.ancho / 44, 7.6, 12);
    const alto = (ancho * zona.alto) / zona.ancho / acortado;
    return { ancho, alto: limitar(alto, ancho * 0.8, ancho * 1.2) };
  }
  const alto = limitar(zona.alto / acortado / 84, 5.4, 10);
  return { ancho: limitar(zona.ancho / 84, alto * 1.1, alto * 1.5), alto };
}

/** Con muchos bloques las torres bajan, para que no se tapen entre ellas. */
export function escalaAltura(ancho: number, alto: number, bloques: number): number {
  return limitar(Math.sqrt((ancho * alto) / Math.max(1, bloques)) * 0.3, 0.27, 0.95);
}
