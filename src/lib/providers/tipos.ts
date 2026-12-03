import type { Sesion } from "@/types/mercado";

/** Serie diaria normalizada, igual para cualquier proveedor y mercado. */
export interface SerieDiaria {
  simbolo: string;
  /** Moneda informada por el proveedor (`null` si no la informa). */
  moneda: string | null;
  zonaHoraria: string;
  /** Sesiones de la más antigua a la más reciente; la última puede estar en curso. */
  sesiones: Sesion[];
  /** Sesiones cuyo cierre se reconstruyó con datos intradía (marcadas `aproximada`). */
  sesionesAproximadas: number;
  /** Último precio y su hora (ISO), según el proveedor. */
  ultimoPrecio: number | null;
  horaUltimoPrecio: string | null;
}

export type RangoHistorico = "1y" | "2y" | "5y";

/** Cambiar de fuente de datos es cambiar esta implementación, no reescribir la app (§6.1). */
export interface MarketDataProvider {
  nombre: string;
  obtenerSerieDiaria(simbolo: string, rango: RangoHistorico): Promise<SerieDiaria>;
}

/** Error de una fuente externa: la app lo convierte en "sin datos" para esa acción. */
export class ErrorFuente extends Error {
  constructor(
    readonly fuente: string,
    readonly simbolo: string,
    mensaje: string,
  ) {
    super(`[${fuente}] ${simbolo}: ${mensaje}`);
    this.name = "ErrorFuente";
  }
}
