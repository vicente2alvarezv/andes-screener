/**
 * Tira de indicadores de cada mercado. Cada nombre dice exactamente qué es la serie: nunca se
 * rotula un sustituto con el nombre de otra cosa (por ejemplo, el dólar de mercado no es el dólar
 * observado del Banco Central).
 */
export interface Indicador {
  codigo: string;
  nombre: string;
  /** Detalle visible bajo el nombre. */
  detalle: string;
  /** `null` = todavía no hay fuente verificada; la tarjeta lo dice. */
  simbolo: string | null;
  unidad: "puntos" | "CLP" | "USD";
  decimales: number;
  /** El índice solo tiene datos intradía en la fuente (ver OpcionesSerie). */
  completarConIntradia?: boolean;
  motivoSinFuente?: string;
}

export const INDICADORES_CHILE: readonly Indicador[] = [
  {
    codigo: "ipsa",
    nombre: "MSCI IPSA",
    detalle: "Índice sin dividendos · desde el 1 sep 2026",
    simbolo: "MXIPSAPC.SN",
    unidad: "puntos",
    decimales: 2,
    completarConIntradia: true,
  },
  {
    codigo: "usdclp",
    nombre: "Dólar",
    detalle: "USD/CLP de mercado (no es el dólar observado)",
    simbolo: "CLP=X",
    unidad: "CLP",
    decimales: 2,
  },
  {
    codigo: "cobre",
    nombre: "Cobre",
    detalle: "Futuro COMEX, US$ por libra",
    simbolo: "HG=F",
    unidad: "USD",
    decimales: 4,
  },
  {
    codigo: "uf",
    nombre: "UF",
    detalle: "Unidad de Fomento",
    simbolo: null,
    unidad: "CLP",
    decimales: 2,
    motivoSinFuente:
      "Sin fuente disponible: mindicador.cl no responde y la API de la CMF requiere una clave.",
  },
];
