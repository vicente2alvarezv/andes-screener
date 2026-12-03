import type { Punto } from "@/types/mercado";

export interface AnalisisDolar {
  /** Dólar observado día a día y, al final, el precio de mercado si es más reciente. */
  serie: Punto[];
  /** `true` si el último punto de la serie es el precio de mercado de ahora. */
  terminaEnMercado: boolean;
  variacion: number;
  maximo: Punto;
  minimo: Punto;
  promedio: number;
  /** Distancia del último valor al promedio, como fracción. */
  sobrePromedio: number;
  /** Cuántos pesos se mueve en un día normal (promedio de los cambios diarios, sin signo). */
  movimientoTipico: number;
}

/**
 * Resumen descriptivo del dólar en una ventana: de dónde viene, entre qué valores se movió y dónde
 * está hoy. No proyecta nada. Necesita al menos 10 valores para decir algo útil.
 */
export function analizarDolar(
  observado: readonly Punto[],
  mercado: Punto | null,
): AnalisisDolar | null {
  if (observado.length < 10) return null;
  const terminaEnMercado = mercado !== null && mercado.fecha > observado.at(-1)!.fecha;
  const serie = terminaEnMercado ? [...observado, mercado] : [...observado];
  const ultimo = serie.at(-1)!.valor;
  const promedio = serie.reduce((suma, p) => suma + p.valor, 0) / serie.length;
  const cambios = observado.slice(1).map((p, i) => Math.abs(p.valor - observado[i]!.valor));
  return {
    serie,
    terminaEnMercado,
    variacion: ultimo / serie[0]!.valor - 1,
    maximo: serie.reduce((a, b) => (b.valor > a.valor ? b : a)),
    minimo: serie.reduce((a, b) => (b.valor < a.valor ? b : a)),
    promedio,
    sobrePromedio: ultimo / promedio - 1,
    movimientoTipico: cambios.reduce((suma, c) => suma + c, 0) / cambios.length,
  };
}

/** Marcas redondas para un eje: entre 3 y 6 valores dentro del rango. */
export function marcasDeEje(minimo: number, maximo: number, deseadas = 4): number[] {
  const rango = maximo - minimo;
  if (!(rango > 0)) return [minimo];
  const base = 10 ** Math.floor(Math.log10(rango / deseadas));
  const paso = [1, 2, 2.5, 5, 10].map((m) => m * base).find((p) => rango / p <= deseadas + 0.5)!;
  const marcas: number[] = [];
  for (let k = Math.ceil(minimo / paso); k * paso <= maximo; k++) {
    marcas.push(Number((k * paso).toPrecision(10)));
  }
  return marcas;
}
