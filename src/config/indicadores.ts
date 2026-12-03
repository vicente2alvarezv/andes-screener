/**
 * Tira de indicadores de cada mercado. Cada nombre dice exactamente qué es la serie: nunca se
 * rotula un sustituto con el nombre de otra cosa (por ejemplo, el dólar de mercado no es el dólar
 * observado del Banco Central, y un ETF de empresas del litio no es el precio del litio).
 */
export interface Indicador {
  codigo: string;
  nombre: string;
  /** Detalle visible bajo el nombre. */
  detalle: string;
  grupo: "Chile" | "EE.UU." | "Mundo";
  /** De dónde sale la serie. `null` = todavía no hay fuente verificada; la tarjeta lo dice. */
  fuente: "yahoo" | "sii" | null;
  /** Símbolo en la fuente (Yahoo). */
  simbolo?: string;
  /** `tasa`: el valor ya es un porcentaje y su cambio se mide en puntos base, no en %. */
  unidad: "puntos" | "CLP" | "USD" | "tasa";
  decimales: number;
  /** El índice solo tiene datos intradía en la fuente (ver OpcionesSerie). */
  completarConIntradia?: boolean;
  /** La serie existe todos los días (UF): los periodos se miden en días corridos. */
  calendario?: boolean;
  motivoSinFuente?: string;
  /** Que suba no es bueno ni malo (VIX): la variación va sin color. */
  neutro?: boolean;
}

export const INDICADORES_CHILE: readonly Indicador[] = [
  {
    codigo: "ipsa",
    nombre: "MSCI IPSA",
    detalle: "Índice sin dividendos · desde el 1 sep 2026",
    grupo: "Chile",
    fuente: "yahoo",
    simbolo: "MXIPSAPC.SN",
    unidad: "puntos",
    decimales: 2,
    completarConIntradia: true,
  },
  {
    codigo: "ech",
    nombre: "Chile en NY",
    detalle: "ETF iShares MSCI Chile (ECH), en US$",
    grupo: "Chile",
    fuente: "yahoo",
    simbolo: "ECH",
    unidad: "USD",
    decimales: 2,
  },
  {
    codigo: "usdclp",
    nombre: "Dólar",
    detalle: "USD/CLP de mercado (no es el dólar observado)",
    grupo: "Chile",
    fuente: "yahoo",
    simbolo: "CLP=X",
    unidad: "CLP",
    decimales: 2,
  },
  {
    codigo: "uf",
    nombre: "UF",
    detalle: "Unidad de Fomento · valor oficial del SII",
    grupo: "Chile",
    fuente: "sii",
    unidad: "CLP",
    decimales: 2,
    calendario: true,
  },
  {
    codigo: "cobre",
    nombre: "Cobre",
    detalle: "Futuro COMEX, US$ por libra",
    grupo: "Chile",
    fuente: "yahoo",
    simbolo: "HG=F",
    unidad: "USD",
    decimales: 4,
  },
  {
    codigo: "sp500",
    nombre: "S&P 500",
    detalle: "Índice de EE.UU.",
    grupo: "Mundo",
    fuente: "yahoo",
    simbolo: "^GSPC",
    unidad: "puntos",
    decimales: 2,
  },
  {
    codigo: "dxy",
    nombre: "Dólar global",
    detalle: "Índice DXY frente a 6 monedas",
    grupo: "Mundo",
    fuente: "yahoo",
    simbolo: "DX-Y.NYB",
    unidad: "puntos",
    decimales: 2,
  },
  {
    // Se probó el Brent (`BZ=F`), pero en Yahoo es un contrato de poco volumen con saltos que no
    // cuadran con el mercado (−5,4 % el 3 dic 2026 cuando la prensa informaba −2 %).
    codigo: "wti",
    nombre: "Petróleo WTI",
    detalle: "Futuro NYMEX, US$ por barril",
    grupo: "Mundo",
    fuente: "yahoo",
    simbolo: "CL=F",
    unidad: "USD",
    decimales: 2,
  },
  {
    codigo: "oro",
    nombre: "Oro",
    detalle: "Futuro COMEX, US$ por onza",
    grupo: "Mundo",
    fuente: "yahoo",
    simbolo: "GC=F",
    unidad: "USD",
    decimales: 2,
  },
  {
    codigo: "tnx",
    nombre: "Bono EE.UU. 10 años",
    detalle: "Rendimiento del Tesoro a 10 años",
    grupo: "Mundo",
    fuente: "yahoo",
    simbolo: "^TNX",
    unidad: "tasa",
    decimales: 2,
  },
];

const deChile = (codigo: string): Indicador => INDICADORES_CHILE.find((i) => i.codigo === codigo)!;

export const INDICADORES_USA: readonly Indicador[] = [
  { ...deChile("sp500"), grupo: "EE.UU.", detalle: "Las 500 mayores empresas" },
  {
    codigo: "nasdaq",
    nombre: "Nasdaq",
    detalle: "Nasdaq Composite · tecnología",
    grupo: "EE.UU.",
    fuente: "yahoo",
    simbolo: "^IXIC",
    unidad: "puntos",
    decimales: 2,
  },
  {
    codigo: "dow",
    nombre: "Dow Jones",
    detalle: "30 empresas industriales",
    grupo: "EE.UU.",
    fuente: "yahoo",
    simbolo: "^DJI",
    unidad: "puntos",
    decimales: 2,
  },
  {
    codigo: "vix",
    nombre: "VIX",
    detalle: "Volatilidad esperada del S&P 500",
    grupo: "EE.UU.",
    fuente: "yahoo",
    simbolo: "^VIX",
    unidad: "puntos",
    decimales: 2,
    neutro: true,
  },
  { ...deChile("tnx"), grupo: "EE.UU." },
  { ...deChile("usdclp"), grupo: "Mundo", nombre: "Dólar en Chile" },
  deChile("dxy"),
  deChile("wti"),
  deChile("oro"),
  {
    codigo: "bitcoin",
    nombre: "Bitcoin",
    detalle: "En US$",
    grupo: "Mundo",
    fuente: "yahoo",
    simbolo: "BTC-USD",
    unidad: "USD",
    decimales: 0,
    calendario: true,
  },
];
