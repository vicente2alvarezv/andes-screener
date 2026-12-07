import { SESIONES_POR_PERIODO, type Periodo } from "@/config/periodos";
import type { Sesion } from "@/types/mercado";
import { indiceSesionHasta } from "./fechas-base";

/** Tramo medido: de qué sesión a qué sesión, por índice dentro de la serie. */
export interface Tramo {
  indiceBase: number;
  indiceFin: number;
}

export type ResultadoVariacion =
  | {
      ok: true;
      tramo: Tramo;
      base: Sesion;
      fin: Sesion;
      /** Variación como fracción: 0,0124 es +1,24 %. */
      variacion: number;
      /** Sesiones transcurridas entre la base y el fin. */
      sesiones: number;
      /** La base o el fin usan un cierre aproximado (D22). */
      aproximada: boolean;
    }
  | { ok: false; motivo: "sin-datos" | "historia-insuficiente" | "rango-invalido" };

/**
 * Tramo de un periodo fijo terminando en la última sesión disponible (o en la última hasta
 * `hasta`). Los periodos se cuentan en sesiones de la propia serie, no en días corridos (D4).
 */
export function tramoDePeriodo(
  sesiones: readonly Sesion[],
  periodo: Periodo,
  hasta?: string,
): Tramo | null {
  const indiceFin = hasta === undefined ? sesiones.length - 1 : indiceSesionHasta(sesiones, hasta);
  if (indiceFin < 0) return null;

  if (periodo === "YTD") {
    const año = sesiones[indiceFin]!.fecha.slice(0, 4);
    const indiceBase = indiceSesionHasta(sesiones, `${Number(año) - 1}-12-31`);
    return indiceBase >= 0 ? { indiceBase, indiceFin } : null;
  }

  const indiceBase = indiceFin - SESIONES_POR_PERIODO[periodo];
  return indiceBase >= 0 ? { indiceBase, indiceFin } : null;
}

/**
 * Tramo de un periodo personalizado (idea 5): la base es el último cierre en `desde` o antes y el
 * fin, la última sesión en `hasta` o antes (o la última disponible).
 */
export function tramoPersonalizado(
  sesiones: readonly Sesion[],
  desde: string,
  hasta?: string,
): Tramo | "rango-invalido" | null {
  if (hasta !== undefined && desde >= hasta) return "rango-invalido";
  const indiceFin = hasta === undefined ? sesiones.length - 1 : indiceSesionHasta(sesiones, hasta);
  const indiceBase = indiceSesionHasta(sesiones, desde);
  if (indiceBase < 0 || indiceFin < 0) return null;
  if (indiceBase >= indiceFin) return "rango-invalido";
  return { indiceBase, indiceFin };
}

/** Variación entre dos sesiones de la serie, con cierres ajustados. */
export function variacionDeTramo(sesiones: readonly Sesion[], tramo: Tramo): ResultadoVariacion {
  const base = sesiones[tramo.indiceBase];
  const fin = sesiones[tramo.indiceFin];
  if (!base || !fin || base.cierreAjustado <= 0) return { ok: false, motivo: "sin-datos" };
  return {
    ok: true,
    tramo,
    base,
    fin,
    variacion: fin.cierreAjustado / base.cierreAjustado - 1,
    sesiones: tramo.indiceFin - tramo.indiceBase,
    aproximada: Boolean(base.aproximada || fin.aproximada),
  };
}

/**
 * Variación de una serie en un periodo fijo. Sin datos o sin historia suficiente devuelve el motivo:
 * la interfaz muestra "—", nunca un número aproximado.
 */
export function calcularVariacion(
  historico: readonly Sesion[],
  periodo: Periodo,
  opciones: { hasta?: string } = {},
): ResultadoVariacion {
  if (historico.length === 0) return { ok: false, motivo: "sin-datos" };
  const tramo = tramoDePeriodo(historico, periodo, opciones.hasta);
  if (!tramo) return { ok: false, motivo: "historia-insuficiente" };
  return variacionDeTramo(historico, tramo);
}

/**
 * Variación en las últimas `sesiones` sesiones de la serie, para periodos que no están en el
 * selector global (los 6 meses de la página de un fondo = 126 sesiones).
 */
export function calcularVariacionSesiones(
  historico: readonly Sesion[],
  sesiones: number,
): ResultadoVariacion {
  if (historico.length === 0) return { ok: false, motivo: "sin-datos" };
  const indiceFin = historico.length - 1;
  const indiceBase = indiceFin - sesiones;
  if (indiceBase < 0) return { ok: false, motivo: "historia-insuficiente" };
  return variacionDeTramo(historico, { indiceBase, indiceFin });
}

/** Variación desde una fecha cualquiera (máquina del tiempo, idea 5). */
export function calcularVariacionDesde(
  historico: readonly Sesion[],
  desde: string,
  hasta?: string,
): ResultadoVariacion {
  if (historico.length === 0) return { ok: false, motivo: "sin-datos" };
  const tramo = tramoPersonalizado(historico, desde, hasta);
  if (tramo === "rango-invalido") return { ok: false, motivo: "rango-invalido" };
  if (!tramo) return { ok: false, motivo: "historia-insuficiente" };
  return variacionDeTramo(historico, tramo);
}
