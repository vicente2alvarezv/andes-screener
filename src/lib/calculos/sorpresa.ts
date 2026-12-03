import { CONFIG_SORPRESA } from "@/config/sorpresa";
import type { Sesion } from "@/types/mercado";
import type { Tramo } from "./variaciones";
import { volatilidadDiaria } from "./volatilidad";

type ConfigSorpresa = typeof CONFIG_SORPRESA;

export type ResultadoSorpresa =
  | {
      ok: true;
      /** Movimiento del periodo medido en desviaciones típicas de la propia acción. */
      z: number;
      sigmaDiaria: number;
      sesiones: number;
    }
  | { ok: false; motivo: "datos-insuficientes"; observaciones: number }
  | { ok: false; motivo: "sin-volatilidad" | "sin-transacciones" | "sin-datos" };

export type CategoriaSorpresa = "normal" | "notable" | "inusual" | "excepcional";

/**
 * ¿Qué tan anormal fue el movimiento para esta acción? (idea 1)
 *
 *   z = ln(P_fin / P_base) / (σ_d · √n)
 *
 * σ_d se estima con las sesiones anteriores al inicio del periodo, así el propio movimiento no
 * infla la vara con que se mide.
 */
export function calcularSorpresa(
  sesiones: readonly Sesion[],
  tramo: Tramo,
  config: ConfigSorpresa = CONFIG_SORPRESA,
): ResultadoSorpresa {
  const base = sesiones[tramo.indiceBase];
  const fin = sesiones[tramo.indiceFin];
  if (!base || !fin || base.cierreAjustado <= 0 || fin.cierreAjustado <= 0) {
    return { ok: false, motivo: "sin-datos" };
  }

  const delPeriodo = sesiones.slice(tramo.indiceBase + 1, tramo.indiceFin + 1);
  if (delPeriodo.every((s) => s.volumen === 0)) return { ok: false, motivo: "sin-transacciones" };

  const volatilidad = volatilidadDiaria(
    sesiones,
    tramo.indiceBase,
    config.ventanaVolatilidad,
    config.minimoObservaciones,
  );
  if (!volatilidad.ok) return volatilidad;
  if (volatilidad.sigma === 0) return { ok: false, motivo: "sin-volatilidad" };

  const n = tramo.indiceFin - tramo.indiceBase;
  const retorno = Math.log(fin.cierreAjustado / base.cierreAjustado);
  return {
    ok: true,
    z: retorno / (volatilidad.sigma * Math.sqrt(n)),
    sigmaDiaria: volatilidad.sigma,
    sesiones: n,
  };
}

export function clasificarSorpresa(
  z: number,
  umbrales: ConfigSorpresa["umbrales"] = CONFIG_SORPRESA.umbrales,
): CategoriaSorpresa {
  const absoluto = Math.abs(z);
  if (absoluto >= umbrales.excepcional) return "excepcional";
  if (absoluto >= umbrales.inusual) return "inusual";
  if (absoluto >= umbrales.notable) return "notable";
  return "normal";
}

function promedio(valores: readonly number[]): number {
  return valores.reduce((suma, v) => suma + v, 0) / valores.length;
}

/**
 * Volumen relativo con el mercado cerrado (la versión intradía, que corrige por la hora del día,
 * llega con las cotizaciones en vivo en la Fase 2).
 * - Un día: volumen del día / promedio de las sesiones anteriores.
 * - Periodo más largo: volumen diario promedio del periodo / promedio de las sesiones previas.
 */
export function volumenRelativo(
  sesiones: readonly Sesion[],
  tramo: Tramo,
  config: ConfigSorpresa["volumenRelativo"] = CONFIG_SORPRESA.volumenRelativo,
): number | null {
  const n = tramo.indiceFin - tramo.indiceBase;
  const ventana = n === 1 ? config.ventanaDia : config.ventanaPeriodo;
  const inicioReferencia = tramo.indiceBase + 1 - ventana;
  if (n < 1 || inicioReferencia < 0) return null;

  const referencia = sesiones.slice(inicioReferencia, tramo.indiceBase + 1).map((s) => s.volumen);
  const periodo = sesiones.slice(tramo.indiceBase + 1, tramo.indiceFin + 1).map((s) => s.volumen);
  const base = promedio(referencia);
  return base > 0 ? promedio(periodo) / base : null;
}
