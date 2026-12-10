import type { Empresa } from "@/types/mercado";

/**
 * ETF populares de EE.UU. (D57). La persona los pidió el 2026-12-10: invierte en algunos (por
 * ejemplo NVDL, Nvidia 2x) y no aparecían. Los 67 se verificaron en Yahoo Finance ese día: todos
 * cotizan, con su nombre oficial y su bolsa. Van aparte de las acciones en el screener, para no
 * mover el mapa de calor ni los rankings, pero en las mismas API que lee Cumbre.
 */
export const VERIFICACION_ETFS_USA = {
  fecha: "2026-12-10",
  fuentes: ["Yahoo Finance (quoteType ETF, nombre y bolsa de cada uno)"],
} as const;

export const CATEGORIAS_ETF = [
  "ETF índice",
  "ETF sectorial",
  "ETF dividendos",
  "ETF bonos",
  "ETF materias primas",
  "ETF cripto",
  "ETF país",
  "ETF apalancado",
  "ETF inverso",
] as const;
export type CategoriaEtf = (typeof CATEGORIAS_ETF)[number];

/** Bolsa para el enlace a Google Finance (NYSE Arca, Nasdaq o Cboe). */
type BolsaEtf = "NYSEARCA" | "NASDAQ" | "BATS";

/** Cuántas veces el movimiento diario busca (negativo: al revés) y de qué. */
type Palanca = [veces: 2 | 3 | -3, de: string];

type Fila = [
  ticker: string,
  nombre: string,
  /** Como lo busca la gente: "Nvidia 2x Long". */
  nombreCorto: string,
  categoria: CategoriaEtf,
  bolsa: BolsaEtf,
  /** Qué sigue, en una frase. Para los apalancados se arma con `Palanca`. */
  sigue: string | Palanca,
];

const SP500 = "Sigue al S&P 500, las 500 empresas más grandes de EE.UU.";
const NASDAQ100 = "Sigue al Nasdaq 100, las 100 mayores empresas no financieras del Nasdaq.";
const BONOS_TOTAL =
  "Sigue a los bonos de EE.UU. con grado de inversión: del Tesoro, de empresas e hipotecarios.";

const FILAS: readonly Fila[] = [
  // Índices amplios
  ["SPY", "SPDR S&P 500 ETF Trust", "S&P 500 (SPDR)", "ETF índice", "NYSEARCA", SP500],
  ["VOO", "Vanguard S&P 500 ETF", "S&P 500 (Vanguard)", "ETF índice", "NYSEARCA", SP500],
  ["IVV", "iShares Core S&P 500 ETF", "S&P 500 (iShares)", "ETF índice", "NYSEARCA", SP500],
  [
    "VTI",
    "Vanguard Total Stock Market ETF",
    "Bolsa total de EE.UU. (Vanguard)",
    "ETF índice",
    "NYSEARCA",
    "Sigue a casi todas las acciones de EE.UU., grandes y pequeñas.",
  ],
  ["QQQ", "Invesco QQQ Trust", "Nasdaq 100 (Invesco QQQ)", "ETF índice", "NASDAQ", NASDAQ100],
  [
    "QQQM",
    "Invesco NASDAQ 100 ETF",
    "Nasdaq 100 (Invesco QQQM)",
    "ETF índice",
    "NASDAQ",
    NASDAQ100,
  ],
  [
    "DIA",
    "SPDR Dow Jones Industrial Average ETF Trust",
    "Dow Jones (SPDR)",
    "ETF índice",
    "NYSEARCA",
    "Sigue al Dow Jones, 30 grandes empresas de EE.UU.",
  ],
  [
    "IWM",
    "iShares Russell 2000 ETF",
    "Russell 2000 (iShares)",
    "ETF índice",
    "NYSEARCA",
    "Sigue al Russell 2000, unas 2.000 empresas pequeñas de EE.UU.",
  ],
  [
    "VT",
    "Vanguard Total World Stock ETF",
    "Acciones del mundo (Vanguard)",
    "ETF índice",
    "NYSEARCA",
    "Sigue a acciones de todo el mundo, de países desarrollados y emergentes.",
  ],
  [
    "VEA",
    "Vanguard FTSE Developed Markets ETF",
    "Países desarrollados sin EE.UU. (Vanguard)",
    "ETF índice",
    "NYSEARCA",
    "Sigue a acciones de países desarrollados fuera de EE.UU., como Europa y Japón.",
  ],
  [
    "VWO",
    "Vanguard FTSE Emerging Markets ETF",
    "Mercados emergentes (Vanguard)",
    "ETF índice",
    "NYSEARCA",
    "Sigue a acciones de países emergentes, como China, India y Brasil.",
  ],
  [
    "EFA",
    "iShares MSCI EAFE ETF",
    "Países desarrollados sin EE.UU. (iShares)",
    "ETF índice",
    "NYSEARCA",
    "Sigue al MSCI EAFE: acciones de Europa, Australasia y el Lejano Oriente.",
  ],
  [
    "EEM",
    "iShares MSCI Emerging Markets ETF",
    "Mercados emergentes (iShares)",
    "ETF índice",
    "NYSEARCA",
    "Sigue al MSCI Emerging Markets: acciones de países emergentes.",
  ],
  // Sectores y temas
  [
    "XLK",
    "Technology Select Sector SPDR ETF",
    "Tecnología del S&P 500 (SPDR)",
    "ETF sectorial",
    "NYSEARCA",
    "Sigue a las empresas de tecnología del S&P 500.",
  ],
  [
    "XLF",
    "Financial Select Sector SPDR ETF",
    "Financiero del S&P 500 (SPDR)",
    "ETF sectorial",
    "NYSEARCA",
    "Sigue a los bancos, aseguradoras y otras financieras del S&P 500.",
  ],
  [
    "XLE",
    "Energy Select Sector SPDR ETF",
    "Energía del S&P 500 (SPDR)",
    "ETF sectorial",
    "NYSEARCA",
    "Sigue a las petroleras y otras empresas de energía del S&P 500.",
  ],
  [
    "XLV",
    "Health Care Select Sector SPDR ETF",
    "Salud del S&P 500 (SPDR)",
    "ETF sectorial",
    "NYSEARCA",
    "Sigue a las empresas de salud del S&P 500: farmacéuticas, seguros y equipos médicos.",
  ],
  [
    "XLY",
    "Consumer Discretionary Select Sector SPDR ETF",
    "Consumo discrecional del S&P 500 (SPDR)",
    "ETF sectorial",
    "NYSEARCA",
    "Sigue a las empresas de consumo no esencial del S&P 500, como Amazon y Tesla.",
  ],
  [
    "XLI",
    "Industrial Select Sector SPDR ETF",
    "Industrial del S&P 500 (SPDR)",
    "ETF sectorial",
    "NYSEARCA",
    "Sigue a las empresas industriales del S&P 500: aviones, maquinaria y transporte.",
  ],
  [
    "SMH",
    "VanEck Semiconductor ETF",
    "Semiconductores (VanEck)",
    "ETF sectorial",
    "NASDAQ",
    "Sigue a las mayores empresas de chips del mundo que cotizan en EE.UU.",
  ],
  [
    "SOXX",
    "iShares Semiconductor ETF",
    "Semiconductores (iShares)",
    "ETF sectorial",
    "NASDAQ",
    "Sigue a empresas de chips que cotizan en EE.UU.",
  ],
  [
    "ARKK",
    "ARK Innovation ETF",
    "ARK Innovation",
    "ETF sectorial",
    "BATS",
    "Fondo de gestión activa que elige empresas de innovación; no sigue un índice.",
  ],
  [
    "ICLN",
    "iShares Global Clean Energy ETF",
    "Energía limpia (iShares)",
    "ETF sectorial",
    "NASDAQ",
    "Sigue a empresas de energía solar, eólica y otras renovables del mundo.",
  ],
  [
    "XBI",
    "SPDR S&P Biotech ETF",
    "Biotecnología (SPDR)",
    "ETF sectorial",
    "NYSEARCA",
    "Sigue a empresas de biotecnología de EE.UU., con pesos parejos.",
  ],
  // Dividendos e ingreso
  [
    "SCHD",
    "Schwab U.S. Dividend Equity ETF",
    "Dividendos de EE.UU. (Schwab)",
    "ETF dividendos",
    "NYSEARCA",
    "Sigue a 100 empresas de EE.UU. que pagan dividendos de forma constante.",
  ],
  [
    "VYM",
    "Vanguard High Dividend Yield ETF",
    "Altos dividendos (Vanguard)",
    "ETF dividendos",
    "NYSEARCA",
    "Sigue a empresas de EE.UU. con dividendos altos.",
  ],
  [
    "JEPI",
    "JPMorgan Equity Premium Income ETF",
    "JPMorgan Premium Income (JEPI)",
    "ETF dividendos",
    "NYSEARCA",
    "Acciones de EE.UU. más opciones que generan un ingreso mensual; de gestión activa.",
  ],
  [
    "JEPQ",
    "JPMorgan Nasdaq Equity Premium Income ETF",
    "JPMorgan Nasdaq Premium Income (JEPQ)",
    "ETF dividendos",
    "NASDAQ",
    "Acciones del Nasdaq 100 más opciones que generan un ingreso mensual; de gestión activa.",
  ],
  // Bonos
  [
    "BND",
    "Vanguard Total Bond Market ETF",
    "Bonos de EE.UU. (Vanguard)",
    "ETF bonos",
    "NASDAQ",
    BONOS_TOTAL,
  ],
  [
    "AGG",
    "iShares Core U.S. Aggregate Bond ETF",
    "Bonos de EE.UU. (iShares)",
    "ETF bonos",
    "NYSEARCA",
    BONOS_TOTAL,
  ],
  [
    "TLT",
    "iShares 20+ Year Treasury Bond ETF",
    "Tesoro de EE.UU. a más de 20 años",
    "ETF bonos",
    "NASDAQ",
    "Bonos del Tesoro de EE.UU. que vencen en más de 20 años: se mueven mucho con las tasas.",
  ],
  [
    "IEF",
    "iShares 7-10 Year Treasury Bond ETF",
    "Tesoro de EE.UU. a 7–10 años",
    "ETF bonos",
    "NASDAQ",
    "Bonos del Tesoro de EE.UU. que vencen en 7 a 10 años.",
  ],
  [
    "SHY",
    "iShares 1-3 Year Treasury Bond ETF",
    "Tesoro de EE.UU. a 1–3 años",
    "ETF bonos",
    "NASDAQ",
    "Bonos del Tesoro de EE.UU. que vencen en 1 a 3 años: se mueven poco con las tasas.",
  ],
  [
    "LQD",
    "iShares iBoxx $ Investment Grade Corporate Bond ETF",
    "Bonos de empresas, grado de inversión (iShares)",
    "ETF bonos",
    "NYSEARCA",
    "Bonos de grandes empresas de EE.UU. con buena calificación de riesgo.",
  ],
  [
    "HYG",
    "iShares iBoxx $ High Yield Corporate Bond ETF",
    "Bonos de alto rendimiento (iShares)",
    "ETF bonos",
    "NYSEARCA",
    "Bonos de empresas de EE.UU. con calificación más baja (high yield): pagan más y arriesgan más.",
  ],
  [
    "TIP",
    "iShares TIPS Bond ETF",
    "Tesoro de EE.UU. con inflación (TIPS)",
    "ETF bonos",
    "NYSEARCA",
    "Bonos del Tesoro de EE.UU. que se reajustan con la inflación.",
  ],
  // Materias primas
  [
    "GLD",
    "SPDR Gold Shares",
    "Oro (SPDR)",
    "ETF materias primas",
    "NYSEARCA",
    "Sigue al precio del oro; el fondo guarda oro físico.",
  ],
  [
    "IAU",
    "iShares Gold Trust",
    "Oro (iShares)",
    "ETF materias primas",
    "NYSEARCA",
    "Sigue al precio del oro; el fondo guarda oro físico.",
  ],
  [
    "SLV",
    "iShares Silver Trust",
    "Plata (iShares)",
    "ETF materias primas",
    "NYSEARCA",
    "Sigue al precio de la plata; el fondo guarda plata física.",
  ],
  [
    "USO",
    "United States Oil Fund",
    "Petróleo WTI (USO)",
    "ETF materias primas",
    "NYSEARCA",
    "Sigue al petróleo WTI con contratos futuros, así que puede alejarse del precio del día.",
  ],
  // Cripto
  [
    "IBIT",
    "iShares Bitcoin Trust ETF",
    "Bitcoin (iShares)",
    "ETF cripto",
    "NASDAQ",
    "Sigue al precio del bitcoin; el fondo guarda bitcoins.",
  ],
  [
    "FBTC",
    "Fidelity Wise Origin Bitcoin Fund",
    "Bitcoin (Fidelity)",
    "ETF cripto",
    "BATS",
    "Sigue al precio del bitcoin; el fondo guarda bitcoins.",
  ],
  // Países
  [
    "ECH",
    "iShares MSCI Chile ETF",
    "Chile (iShares)",
    "ETF país",
    "BATS",
    "Sigue al MSCI Chile: las principales acciones chilenas, medidas en dólares.",
  ],
  [
    "EWZ",
    "iShares MSCI Brazil ETF",
    "Brasil (iShares)",
    "ETF país",
    "NYSEARCA",
    "Sigue al MSCI Brasil: las principales acciones brasileñas, medidas en dólares.",
  ],
  [
    "FXI",
    "iShares China Large-Cap ETF",
    "China grandes empresas (iShares)",
    "ETF país",
    "NYSEARCA",
    "Sigue a 50 grandes empresas chinas que cotizan en Hong Kong.",
  ],
  [
    "EWJ",
    "iShares MSCI Japan ETF",
    "Japón (iShares)",
    "ETF país",
    "NYSEARCA",
    "Sigue al MSCI Japón: las principales acciones japonesas, medidas en dólares.",
  ],
  [
    "INDA",
    "iShares MSCI India ETF",
    "India (iShares)",
    "ETF país",
    "BATS",
    "Sigue al MSCI India: las principales acciones indias, medidas en dólares.",
  ],
  [
    "ILF",
    "iShares Latin America 40 ETF",
    "Latinoamérica 40 (iShares)",
    "ETF país",
    "NYSEARCA",
    "Sigue a 40 grandes empresas de Brasil, México, Chile, Perú y Colombia.",
  ],
  // Apalancados e inversos: buscan un múltiplo del movimiento de cada día.
  [
    "NVDL",
    "GraniteShares 2x Long NVDA Daily ETF",
    "Nvidia 2x Long (GraniteShares)",
    "ETF apalancado",
    "NASDAQ",
    [2, "Nvidia"],
  ],
  [
    "NVDU",
    "Direxion Daily NVDA Bull 2X Shares",
    "Nvidia 2x Long (Direxion)",
    "ETF apalancado",
    "NASDAQ",
    [2, "Nvidia"],
  ],
  [
    "NVDX",
    "T-Rex 2X Long NVIDIA Daily Target ETF",
    "Nvidia 2x Long (T-Rex)",
    "ETF apalancado",
    "BATS",
    [2, "Nvidia"],
  ],
  [
    "TSLL",
    "Direxion Daily TSLA Bull 2X Shares",
    "Tesla 2x Long (Direxion)",
    "ETF apalancado",
    "NASDAQ",
    [2, "Tesla"],
  ],
  [
    "AAPU",
    "Direxion Daily AAPL Bull 2X Shares",
    "Apple 2x Long (Direxion)",
    "ETF apalancado",
    "NASDAQ",
    [2, "Apple"],
  ],
  [
    "GGLL",
    "Direxion Daily GOOGL Bull 2X Shares",
    "Alphabet 2x Long (Direxion)",
    "ETF apalancado",
    "NASDAQ",
    [2, "Alphabet (Google)"],
  ],
  [
    "AMZU",
    "Direxion Daily AMZN Bull 2X Shares",
    "Amazon 2x Long (Direxion)",
    "ETF apalancado",
    "NASDAQ",
    [2, "Amazon"],
  ],
  [
    "METU",
    "Direxion Daily META Bull 2X ETF",
    "Meta 2x Long (Direxion)",
    "ETF apalancado",
    "NASDAQ",
    [2, "Meta"],
  ],
  [
    "CONL",
    "GraniteShares 2x Long COIN Daily ETF",
    "Coinbase 2x Long (GraniteShares)",
    "ETF apalancado",
    "NASDAQ",
    [2, "Coinbase"],
  ],
  [
    "MSTU",
    "T-Rex 2X Long MSTR Daily Target ETF",
    "Strategy (MSTR) 2x Long (T-Rex)",
    "ETF apalancado",
    "BATS",
    [2, "Strategy (MSTR)"],
  ],
  [
    "TQQQ",
    "ProShares UltraPro QQQ",
    "Nasdaq 100 3x Long (ProShares)",
    "ETF apalancado",
    "NASDAQ",
    [3, "el Nasdaq 100"],
  ],
  [
    "UPRO",
    "ProShares UltraPro S&P500",
    "S&P 500 3x Long (ProShares)",
    "ETF apalancado",
    "NYSEARCA",
    [3, "el S&P 500"],
  ],
  [
    "SPXL",
    "Direxion Daily S&P500 Bull 3X Shares",
    "S&P 500 3x Long (Direxion)",
    "ETF apalancado",
    "NYSEARCA",
    [3, "el S&P 500"],
  ],
  [
    "SOXL",
    "Direxion Daily Semiconductor Bull 3X Shares",
    "Semiconductores 3x Long (Direxion)",
    "ETF apalancado",
    "NYSEARCA",
    [3, "un índice de semiconductores"],
  ],
  [
    "TNA",
    "Direxion Daily Small Cap Bull 3X Shares",
    "Russell 2000 3x Long (Direxion)",
    "ETF apalancado",
    "NYSEARCA",
    [3, "el Russell 2000"],
  ],
  [
    "LABU",
    "Direxion Daily S&P Biotech Bull 3X Shares",
    "Biotecnología 3x Long (Direxion)",
    "ETF apalancado",
    "NYSEARCA",
    [3, "un índice de biotecnología"],
  ],
  [
    "FAS",
    "Direxion Daily Financial Bull 3X Shares",
    "Financiero 3x Long (Direxion)",
    "ETF apalancado",
    "NYSEARCA",
    [3, "un índice de financieras"],
  ],
  [
    "SQQQ",
    "ProShares UltraPro Short QQQ",
    "Nasdaq 100 3x Short (ProShares)",
    "ETF inverso",
    "NASDAQ",
    [-3, "el Nasdaq 100"],
  ],
  [
    "SOXS",
    "Direxion Daily Semiconductor Bear 3X Shares",
    "Semiconductores 3x Short (Direxion)",
    "ETF inverso",
    "NYSEARCA",
    [-3, "un índice de semiconductores"],
  ],
];

/** Descripción neutra de un ETF apalancado o inverso (sin consejos, regla de la CMF). */
export function descripcionPalanca([veces, de]: Palanca): string {
  const multiplo = Math.abs(veces) === 2 ? "doble" : "triple";
  // "de el Nasdaq 100" se contrae: "del Nasdaq 100".
  const deQue = de.startsWith("el ") ? `del ${de.slice(3)}` : `de ${de}`;
  return veces > 0
    ? `Busca el ${multiplo} del movimiento diario ${deQue}; en varios días puede alejarse del ${multiplo}.`
    : `Busca el ${multiplo} del movimiento diario ${deQue}, pero al revés: sube cuando baja; en varios días puede alejarse de eso.`;
}

export const ETFS_USA: readonly Empresa[] = FILAS.map(
  ([ticker, nombre, nombreCorto, categoria, bolsa, sigue]) => ({
    ticker,
    simboloYahoo: ticker,
    nombre,
    nombreCorto,
    sector: categoria,
    bolsa,
    tipo: "etf",
    descripcion: typeof sigue === "string" ? sigue : descripcionPalanca(sigue),
  }),
);
