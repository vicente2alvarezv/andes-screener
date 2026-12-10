import type { Empresa, MonedaNativa } from "@/types/mercado";
import { INDICADORES_CHILE, INDICADORES_USA, type Indicador } from "./indicadores";
import type { MercadoId } from "./mercados";
import { SECTORES_CHILE, UNIVERSO_CHILE } from "./universo-chile";
import { ETFS_USA } from "./etfs-usa";
import { SECTORES_USA, UNIVERSO_USA } from "./universo-usa";

/** Lo que cambia entre mercados. La página, los cálculos y los componentes son los mismos. */
export interface DefinicionMercado {
  universo: readonly Empresa[];
  sectores: readonly string[];
  indicadores: readonly Indicador[];
  moneda: MonedaNativa;
  /** Cómo se nombra el conjunto de acciones en los títulos. */
  universoTexto: string;
  bolsaTexto: string;
  /** Acciones que se piden a la vez. En Santiago cada una son dos peticiones (D22). */
  concurrencia: number;
  /** Cada cuántos segundos se renueva el resultado, con la bolsa abierta y cerrada. */
  refresco: { abierta: number; cerrada: number };
}

export const DEFINICIONES: Record<MercadoId, DefinicionMercado> = {
  chile: {
    universo: UNIVERSO_CHILE,
    sectores: SECTORES_CHILE,
    indicadores: INDICADORES_CHILE,
    moneda: "CLP",
    universoTexto: "acciones del MSCI IPSA",
    bolsaTexto: "Bolsa de Santiago",
    concurrencia: 12,
    refresco: { abierta: 120, cerrada: 300 },
  },
  internacional: {
    // Las acciones y, al final, los ETF (D57): el screener los muestra aparte.
    universo: [...UNIVERSO_USA, ...ETFS_USA],
    sectores: SECTORES_USA,
    indicadores: INDICADORES_USA,
    moneda: "USD",
    universoTexto: "mayores empresas de Estados Unidos",
    bolsaTexto: "Bolsa de Nueva York",
    concurrencia: 25,
    // Resultado más pesado (100 acciones): se renueva con menos frecuencia para no gastar el cupo.
    refresco: { abierta: 180, cerrada: 900 },
  },
};

export function segundosRefresco(mercado: MercadoId, estadoMercado: string | null): number {
  const { abierta, cerrada } = DEFINICIONES[mercado].refresco;
  return estadoMercado === "REGULAR" ? abierta : cerrada;
}
