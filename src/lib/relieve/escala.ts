/**
 * Color y altura de un bloque. Los dos dicen lo mismo, cuánto cambió el precio, así que nadie depende
 * solo del color. `proporcion` es el cambio dividido por el umbral del periodo: ±1 es el tono pleno.
 */
import { limitar } from "./giro";

export type Rgb = readonly [number, number, number];

/** Tonos con texto blanco legible encima, iguales en los dos temas. Verde sube, rojo baja. */
const NEUTRO: Rgb = [84, 92, 101];
const SIN_DATO: Rgb = [62, 69, 77];
const SUBE: { suave: Rgb; pleno: Rgb } = { suave: [42, 112, 80], pleno: [12, 152, 82] };
const BAJA: { suave: Rgb; pleno: Rgb } = { suave: [142, 64, 62], pleno: [212, 42, 38] };

export function mezclar(a: Rgb, b: Rgb, cuanto: number): Rgb {
  const canal = (i: 0 | 1 | 2) => Math.round(a[i] + (b[i] - a[i]) * cuanto);
  return [canal(0), canal(1), canal(2)];
}

export function colorBloque(proporcion: number | null): Rgb {
  if (proporcion === null) return SIN_DATO;
  const fuerza = limitar(Math.abs(proporcion), 0, 1);
  const { suave, pleno } = proporcion >= 0 ? SUBE : BAJA;
  const tono = mezclar(suave, pleno, Math.pow(fuerza, 0.8));
  // Cerca de 0 % el tono parte en gris: un cambio de 0,01 % no se ve verde.
  return fuerza < 0.05 ? mezclar(NEUTRO, tono, fuerza / 0.05) : tono;
}

/** Altura de un bloque en el mapa plano: apenas un relieve. */
export const ALTURA_PLANA = 0.14;

/** Altura en relieve (sin escalar): 0,8 es "no cambió"; las alzas crecen y las caídas se hunden. */
export function alturaBloque(proporcion: number | null): number {
  if (proporcion === null) return 0.5;
  if (proporcion < 0) return 0.8 - 0.62 * Math.pow(Math.min(1, -proporcion), 0.8);
  return 0.8 + 1.15 * Math.pow(Math.min(1.4, proporcion), 0.9);
}
