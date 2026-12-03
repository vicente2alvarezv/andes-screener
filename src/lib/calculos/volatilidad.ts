import type { Sesion } from "@/types/mercado";
import { preciosConTransacciones, retornosLog } from "./retornos";

/** Desviación estándar muestral (divide por n − 1). `null` con menos de dos valores. */
export function desviacionEstandar(valores: readonly number[]): number | null {
  if (valores.length < 2) return null;
  const media = valores.reduce((suma, v) => suma + v, 0) / valores.length;
  const sumaCuadrados = valores.reduce((suma, v) => suma + (v - media) ** 2, 0);
  return Math.sqrt(sumaCuadrados / (valores.length - 1));
}

export type ResultadoVolatilidad =
  | { ok: true; sigma: number; observaciones: number }
  | { ok: false; motivo: "datos-insuficientes"; observaciones: number };

/**
 * Volatilidad diaria (σ de los retornos log) en las `ventana` sesiones que terminan en
 * `indiceFin`, sin contar días sin transacciones.
 */
export function volatilidadDiaria(
  sesiones: readonly Sesion[],
  indiceFin: number,
  ventana: number,
  minimoObservaciones: number,
): ResultadoVolatilidad {
  const desde = Math.max(0, indiceFin - ventana);
  const precios = preciosConTransacciones(sesiones.slice(desde, indiceFin + 1));
  const retornos = retornosLog(precios);
  const sigma = desviacionEstandar(retornos);
  if (sigma === null || retornos.length < minimoObservaciones) {
    return { ok: false, motivo: "datos-insuficientes", observaciones: retornos.length };
  }
  return { ok: true, sigma, observaciones: retornos.length };
}
