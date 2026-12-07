import { hierarchy, treemap, treemapSquarify } from "d3-hierarchy";

/** Valor del color entre −1 (máxima caída) y +1 (máxima alza), saturado en el umbral. */
export function intensidad(valor: number, umbral: number): number {
  if (!Number.isFinite(valor) || umbral <= 0) return 0;
  return Math.max(-1, Math.min(1, valor / umbral));
}

/**
 * Color de una celda con los tokens del tema (claro u oscuro): mezcla el tono neutro con el de
 * alza o caída según la intensidad. Sin dato, un tono propio que no se confunde con "0 %".
 */
export function colorCelda(valorIntensidad: number | null): string {
  if (valorIntensidad === null) return "var(--heat-sin-dato)";
  const porcentaje = Math.round(Math.abs(valorIntensidad) * 100);
  const tono = valorIntensidad >= 0 ? "var(--heat-pos)" : "var(--heat-neg)";
  return mezclarColor(tono, porcentaje);
}

/**
 * Mezcla en oklab, no en oklch: entre el rojo (tono 25) y el gris azulado (tono 255) oklch toma el
 * camino corto del círculo de tonos y pasa por el morado (D45).
 */
export const mezclarColor = (tono: string, porcentaje: number) =>
  `color-mix(in oklab, ${tono} ${porcentaje}%, var(--heat-neutral))`;

export interface EntradaMapa {
  id: string;
  grupo: string;
  /** Tamaño (capitalización). Las entradas sin tamaño no entran al mapa. */
  peso: number;
}

export interface Rectangulo {
  x: number;
  y: number;
  ancho: number;
  alto: number;
}

export interface LayoutMapa {
  grupos: (Rectangulo & { nombre: string })[];
  celdas: (Rectangulo & { id: string; grupo: string })[];
}

/**
 * Layout del treemap agrupado por sector: tamaño = peso. Se calcula una vez y no depende del
 * color, así que cambiar de periodo solo cambia colores (sin saltos de layout).
 */
export function calcularLayout(
  entradas: readonly EntradaMapa[],
  ancho: number,
  alto: number,
  altoEtiqueta = 18,
): LayoutMapa {
  const validas = entradas.filter((e) => Number.isFinite(e.peso) && e.peso > 0);
  const grupos = [...new Set(validas.map((e) => e.grupo))];
  type Nodo = { nombre: string; peso?: number; hijos?: Nodo[] };
  const raiz: Nodo = {
    nombre: "raiz",
    hijos: grupos.map((grupo) => ({
      nombre: grupo,
      hijos: validas.filter((e) => e.grupo === grupo).map((e) => ({ nombre: e.id, peso: e.peso })),
    })),
  };

  const nodos = treemap<Nodo>()
    .tile(treemapSquarify)
    .size([ancho, alto])
    .paddingOuter(2)
    .paddingTop((n) => (n.depth === 0 ? 0 : altoEtiqueta))
    .paddingInner(2)
    .round(true)(
    hierarchy(raiz, (n) => n.hijos)
      .sum((n) => n.peso ?? 0)
      .sort((a, b) => (b.value ?? 0) - (a.value ?? 0)),
  );

  const rect = (n: { x0: number; y0: number; x1: number; y1: number }): Rectangulo => ({
    x: n.x0,
    y: n.y0,
    ancho: n.x1 - n.x0,
    alto: n.y1 - n.y0,
  });

  return {
    grupos: (nodos.children ?? []).map((g) => ({ ...rect(g), nombre: g.data.nombre })),
    celdas: nodos.leaves().map((h) => ({
      ...rect(h),
      id: h.data.nombre,
      grupo: h.parent?.data.nombre ?? "",
    })),
  };
}

/**
 * Junta en "Otros" los sectores que pesan menos de 1 % del total: solos quedarían tan chicos que la
 * etiqueta taparía a sus acciones. Si hay uno solo, conserva su nombre.
 */
export function agruparChicos(entradas: readonly EntradaMapa[], minimo = 0.01): EntradaMapa[] {
  const pesos = new Map<string, number>();
  for (const e of entradas) pesos.set(e.grupo, (pesos.get(e.grupo) ?? 0) + e.peso);
  const total = [...pesos.values()].reduce((a, b) => a + b, 0);
  const chicos = new Set([...pesos].filter(([, p]) => p < total * minimo).map(([g]) => g));
  if (chicos.size < 2) return [...entradas];
  return entradas.map((e) => (chicos.has(e.grupo) ? { ...e, grupo: "Otros" } : e));
}

/**
 * Tamaño del texto que cabe en una celda: ticker y valor si hay espacio, solo el ticker (girado si hace falta) si no, y
 * `null` si ni eso se leería (la acción igual se puede tocar).
 */
export function tamanoTexto(
  celda: { ancho: number; alto: number },
  ticker: string,
  valor: string,
  minimo: number,
  maximo: number,
): { tamano: number; conValor: boolean; vertical: boolean } | null {
  const ancho = celda.ancho - 5;
  const alto = celda.alto - 4;
  // Anchos medios de Inter: ~0,68 em en mayúsculas semibold y ~0,6 em en cifras (al 80 %).
  const anchoTicker = ancho / (ticker.length * 0.68);
  const ambos = Math.min(anchoTicker, ancho / (valor.length * 0.6 * 0.8), alto / 2.1, maximo);
  if (ambos >= minimo) return { tamano: ambos, conValor: true, vertical: false };
  const solo = Math.min(anchoTicker, alto / 1.1, maximo);
  if (solo >= minimo) return { tamano: solo, conValor: false, vertical: false };
  // Celda alta y angosta: el ticker va girado.
  const girado = Math.min(alto / (ticker.length * 0.68), ancho / 1.1, maximo);
  return girado >= minimo ? { tamano: girado, conValor: false, vertical: true } : null;
}
