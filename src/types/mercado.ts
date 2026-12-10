/**
 * Una sesión bursátil de una serie diaria. `fecha` es la fecha de la sesión en la zona horaria de
 * su bolsa, en formato ISO `AAAA-MM-DD` (así las fechas se comparan como texto).
 */
/** Una acción del universo de un mercado. */
export interface Empresa {
  ticker: string;
  simboloYahoo: string;
  nombre: string;
  nombreCorto: string;
  sector: string;
  /** Bolsa de EE.UU. donde cotiza, para el enlace a Google Finance. */
  bolsa?: "NASDAQ" | "NYSE" | "NYSEARCA" | "BATS";
  /** Acción (por omisión) o ETF (D57). */
  tipo?: TipoInstrumento;
  /** Qué sigue un ETF, en una frase. */
  descripcion?: string;
}

export type TipoInstrumento = "accion" | "etf";

export interface Sesion {
  fecha: string;
  /** Cierre tal como se transó. */
  cierre: number;
  /** Cierre ajustado por dividendos y splits: es el que se usa para todo cálculo de variación. */
  cierreAjustado: number;
  /** Apertura, máximo y mínimo tal como se transaron. Faltan en los días armados con barras intradía. */
  apertura?: number;
  maximo?: number;
  minimo?: number;
  volumen: number;
  /**
   * El cierre no viene de la barra diaria de la fuente sino del último precio intradía de ese día
   * (ver D22). La interfaz lo marca con "≈".
   */
  aproximada?: boolean;
}

/** Un valor fechado de una serie que no es una acción (dólar, UF, cobre…). */
export interface Punto {
  fecha: string;
  valor: number;
}

/** Monedas en que la app puede expresar precios y variaciones (idea 3, lente de moneda). */
export type Moneda = "CLP" | "USD" | "UF";

/** Moneda en que cotiza un instrumento. */
export type MonedaNativa = Exclude<Moneda, "UF">;
