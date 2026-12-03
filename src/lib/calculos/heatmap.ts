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
  return `color-mix(in oklch, ${tono} ${porcentaje}%, var(--heat-neutral))`;
}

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
    .paddingTop(altoEtiqueta)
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
