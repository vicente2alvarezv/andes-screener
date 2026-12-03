import { FUENTE_YAHOO, SIMBOLO_USD_CLP } from "@/config/fuentes";
import type { Periodo } from "@/config/periodos";
import { UNIVERSO_CHILE } from "@/config/universo-chile";
import type { TiposDeCambio } from "@/lib/calculos/monedas";
import type { SerieDiaria } from "@/lib/providers/tipos";
import type { Moneda } from "@/types/mercado";
import { calcularFila, type FilaVariacion } from "./filas";
import { mapearConLimite, obtenerSerieCacheada } from "./series";

/** 2 años alcanzan para 1A (252 sesiones) más las 60 previas que usa la sorpresa. */
const RANGO = "2y" as const;

async function serieOError(simbolo: string): Promise<SerieDiaria | null> {
  try {
    return await obtenerSerieCacheada(simbolo, RANGO);
  } catch (error) {
    console.error(`[mercado-chile] ${simbolo}:`, error instanceof Error ? error.message : error);
    return null;
  }
}

/** Tipos de cambio disponibles hoy. La UF aún no tiene fuente (mindicador caído, CMF sin key). */
async function obtenerTipos(destino: Moneda): Promise<TiposDeCambio | null> {
  if (destino !== "USD") return null;
  const usd = await serieOError(SIMBOLO_USD_CLP);
  if (!usd) return null;
  return {
    clpPorUsd: usd.sesiones.map((s) => ({ fecha: s.fecha, valor: s.cierre })),
    clpPorUf: [],
  };
}

export interface RespuestaMercado {
  mercado: "chile";
  periodo: Periodo;
  moneda: Moneda;
  fuente: { nombre: string; oficial: boolean; retrasoMinutos: number };
  filas: FilaVariacion[];
  sinDatos: number;
}

/** Variaciones del periodo para todo el universo chileno, una fila por acción. */
export async function obtenerMercadoChile(
  periodo: Periodo,
  moneda: Moneda,
): Promise<RespuestaMercado> {
  const [series, tipos] = await Promise.all([
    mapearConLimite(UNIVERSO_CHILE, FUENTE_YAHOO.concurrencia, (e) => serieOError(e.simboloYahoo)),
    obtenerTipos(moneda),
  ]);

  const filas = UNIVERSO_CHILE.map((empresa, i) =>
    calcularFila(empresa, series[i] ?? null, periodo, { origen: "CLP", destino: moneda, tipos }),
  );

  return {
    mercado: "chile",
    periodo,
    moneda,
    fuente: {
      nombre: FUENTE_YAHOO.nombre,
      oficial: FUENTE_YAHOO.oficial,
      retrasoMinutos: FUENTE_YAHOO.retrasoMinutos.chile,
    },
    filas,
    sinDatos: filas.filter((f) => f.variacion === null).length,
  };
}
