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
  /** Cuándo se le pidió la serie a la fuente (ISO). Con caché, puede ser hasta 2 min atrás. */
  consultadoEn: string;
}

export type RangoHistorico = "1y" | "2y" | "5y";

export interface OpcionesSerie {
  /**
   * Agregar como sesiones aproximadas los días que solo existen en datos intradía. Lo usa el
   * MSCI IPSA, que en Yahoo no tiene histórico diario pero sí barras horarias desde sep 2026.
   */
  completarConIntradia?: boolean;
}

/** Datos de una acción que no salen de la serie de precios. `null` = la fuente no lo entrega. */
export interface Fundamentales {
  simbolo: string;
  capitalizacion: number | null;
  pu: number | null;
  /** Dividend yield como fracción (0,046 = 4,6 %). */
  dividendYield: number | null;
  minimo52: number | null;
  maximo52: number | null;
  retrasoMinutos: number | null;
  /** Estado informado por la fuente: REGULAR, PRE, POST, CLOSED… */
  estadoMercado: string | null;
  precio: number | null;
  /** Hora (ISO) de `precio`. */
  horaPrecio: string | null;
  cierreAnterior: number | null;
  /** Último precio antes de la apertura o después del cierre, si es posterior a `precio`. */
  fueraDeHorario: { precio: number; hora: string; momento: "antes" | "despues" } | null;
}

export interface PrecioDelDia {
  /** Milisegundos desde 1970. */
  hora: number;
  precio: number;
}

/** Cambiar de fuente de datos es cambiar esta implementación, no reescribir la app (§6.1). */
export interface MarketDataProvider {
  nombre: string;
  obtenerSerieDiaria(
    simbolo: string,
    rango: RangoHistorico,
    opciones?: OpcionesSerie,
  ): Promise<SerieDiaria>;
  obtenerFundamentales(simbolos: readonly string[]): Promise<Fundamentales[]>;
  /** Precios de la jornada en curso cada 15 minutos, con o sin los de fuera de horario. */
  obtenerPreciosDelDia(simbolo: string, conFueraDeHorario?: boolean): Promise<PrecioDelDia[]>;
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
