// Series sintéticas para tests. Nunca se usan fuera de tests/.
import type { Sesion } from "@/types/mercado";

/** Fechas hábiles (lunes a viernes) desde `desde`, saltándose las fechas de `feriados`. */
export function fechasHabiles(desde: string, cantidad: number, feriados: string[] = []): string[] {
  const fechas: string[] = [];
  let t = Date.parse(`${desde}T00:00:00Z`);
  while (fechas.length < cantidad) {
    const fecha = new Date(t).toISOString().slice(0, 10);
    const dia = new Date(t).getUTCDay();
    if (dia !== 0 && dia !== 6 && !feriados.includes(fecha)) fechas.push(fecha);
    t += 86_400_000;
  }
  return fechas;
}

/** Serie con los precios dados en días hábiles consecutivos. */
export function serie(
  desde: string,
  precios: number[],
  opciones: { volumen?: number; feriados?: string[] } = {},
): Sesion[] {
  const fechas = fechasHabiles(desde, precios.length, opciones.feriados);
  return precios.map((precio, i) => ({
    fecha: fechas[i]!,
    cierre: precio,
    cierreAjustado: precio,
    volumen: opciones.volumen ?? 1000,
  }));
}

/** Precios que siguen exactamente los retornos log dados, partiendo de `inicial`. */
export function preciosDesdeRetornos(retornos: number[], inicial = 100): number[] {
  const precios = [inicial];
  for (const r of retornos) precios.push(precios[precios.length - 1]! * Math.exp(r));
  return precios;
}
