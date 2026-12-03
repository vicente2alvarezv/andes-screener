import type { Moneda, MonedaNativa, Punto, Sesion } from "@/types/mercado";
import { valorAsOf } from "./retornos";

export interface TiposDeCambio {
  /** Pesos por dólar (cierre diario de CLP=X, no el dólar observado: ver idea 3). */
  clpPorUsd: readonly Punto[];
  /** Pesos por UF, por día calendario. */
  clpPorUf: readonly Punto[];
}

/** Antigüedad máxima de un tipo de cambio para usarlo en una fecha. */
export const MAX_DIAS_HABILES_TIPO_CAMBIO = 3;

/**
 * Factor que convierte un precio de la moneda nativa a la moneda destino en una fecha, o `null`
 * si falta algún tipo de cambio válido para ese día.
 */
export function factorConversion(
  origen: MonedaNativa,
  destino: Moneda,
  fecha: string,
  tipos: TiposDeCambio,
): number | null {
  if (origen === destino) return 1;
  const usd = () => valorAsOf(tipos.clpPorUsd, fecha, MAX_DIAS_HABILES_TIPO_CAMBIO);
  const uf = () => valorAsOf(tipos.clpPorUf, fecha, MAX_DIAS_HABILES_TIPO_CAMBIO);

  // A pesos primero y desde ahí a la moneda destino.
  const aPesos = origen === "CLP" ? 1 : usd();
  if (aPesos === null) return null;
  if (destino === "CLP") return aPesos;
  const divisor = destino === "USD" ? usd() : uf();
  return divisor === null || divisor <= 0 ? null : aPesos / divisor;
}

/**
 * Expresa una serie de precios en otra moneda (idea 3). Se convierte la serie y no la variación:
 * así `calcularVariacion`, la sorpresa y la descomposición se aplican sin cambios. Las sesiones sin
 * tipo de cambio válido quedan fuera (nunca se interpola).
 */
export function convertirSerie(
  sesiones: readonly Sesion[],
  origen: MonedaNativa,
  destino: Moneda,
  tipos: TiposDeCambio,
): Sesion[] {
  if (origen === destino) return [...sesiones];
  const convertidas: Sesion[] = [];
  for (const sesion of sesiones) {
    const factor = factorConversion(origen, destino, sesion.fecha, tipos);
    if (factor === null) continue;
    convertidas.push({
      ...sesion,
      cierre: sesion.cierre * factor,
      cierreAjustado: sesion.cierreAjustado * factor,
    });
  }
  return convertidas;
}
