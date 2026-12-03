/**
 * Noticias (Fase 4): fuentes RSS verificadas el 2026-12-03 y reglas para elegir las que afectan a
 * empresas del universo. La selección es por reglas explícitas, no por IA, y cada noticia destacada
 * dice por qué está ahí. Solo se muestran titular, medio, hora y enlace (nunca el texto completo).
 */
import type { MercadoId } from "./mercados";
import { UNIVERSO_USA } from "./universo-usa";

export interface FuenteNoticias {
  id: string;
  nombre: string;
  nombreCorto: string;
  url: string;
}

export const FUENTES_NOTICIAS_CHILE: readonly FuenteNoticias[] = [
  {
    id: "df",
    nombre: "Diario Financiero",
    nombreCorto: "DF",
    url: "https://www.df.cl/noticias/site/list/port/rss.xml",
  },
  {
    id: "pulso",
    nombre: "La Tercera · Pulso",
    nombreCorto: "Pulso",
    url: "https://www.latercera.com/arc/outboundfeeds/rss/category/pulso/?outputType=xml",
  },
  {
    id: "cooperativa",
    nombre: "Cooperativa · Economía",
    nombreCorto: "Cooperativa",
    url: "https://www.cooperativa.cl/noticias/site/tax/port/all/rss_6___1.xml",
  },
];

export const CONFIG_NOTICIAS = {
  /** Se vuelven a pedir los feeds como máximo cada 5 minutos. */
  revalidarCada: 300,
  tiempoMaximoMs: 8000,
  /** Solo noticias de las últimas 36 horas. */
  ventanaHoras: 36,
  /** Una noticia es "nueva" durante su primera hora. */
  minutosNueva: 60,
  destacadas: 5,
  ultimas: 12,
  /** Una nota que nombra a más empresas que esto es un resumen o ranking, no una noticia de ellas. */
  maximoEmpresasPorNoticia: 3,
  /** Dos titulares son la misma noticia si comparten al menos este Jaccard y estas palabras. */
  similitudMinima: 0.4,
  palabrasComunesMinimas: 4,
  /** El puntaje se divide por (1 + horas / vidaMediaHoras): lo reciente pesa más. */
  vidaMediaHoras: 12,
  puntos: {
    porEmpresa: 3,
    porTema: 1.5,
    maximoTemas: 2,
    porMedioAdicional: 1.5,
    sorpresaAlta: 2,
    sorpresaMedia: 1,
  },
} as const;

/**
 * Temas que suelen mover una acción. Se buscan en el titular y la bajada, sin tildes y en
 * minúsculas. El nombre es lo que se muestra en "por qué está aquí".
 */
export const TEMAS_RELEVANTES: readonly { nombre: string; patron: RegExp }[] = [
  {
    nombre: "resultados",
    patron: /\b(utilidad(es)?|ganancias?|perdidas?|resultados|ebitda|ingresos)\b/,
  },
  { nombre: "dividendos", patron: /\bdividendos?\b/ },
  {
    nombre: "compra, venta o fusión",
    patron:
      /\b(fusion(a|an)?|adquisicion|adquiere|compra (de|del) (la|el|su|sus)|vende (su|sus|la|el)|venta de (su|sus|la|el|acciones|participacion|filial|activos)|opa|oferta publica de adquisicion|toma de control)\b/,
  },
  {
    nombre: "financiamiento",
    patron:
      /\b(aumento de capital|emision de (bonos|acciones|deuda)|bonos?|colocacion|ipo|apertura en bolsa|deslist\w*)\b/,
  },
  {
    // "demanda" sola no: casi siempre es demanda de mercado ("demanda hipotecaria").
    nombre: "regulador o tribunales",
    patron:
      /\b(cmf|hecho esencial|multas?|sancion\w*|formula cargos|cargos contra|demanda (judicial|colectiva|contra)|demandas contra|querella|fne|tribunal\w*|sma)\b/,
  },
  {
    nombre: "gobierno corporativo",
    patron: /\b(gerente general|renuncia\w*|directorio|nombra\w*|sucesion)\b/,
  },
  {
    nombre: "clasificación de riesgo",
    patron: /\b(clasificacion de riesgo|rating|fitch|moody'?s|feller|humphreys)\b/,
  },
  {
    nombre: "operación",
    patron:
      /\b(huelga|paro|cierre de (planta|faena|operaciones|tiendas?|mina|locales)|accidente|incendio|ciberataque)\b/,
  },
];

/**
 * Cómo se nombra a cada empresa en la prensa. Conservador a propósito: "Santander" solo no basta
 * (puede ser el grupo español), ni "Latam" (también es "Latinoamérica") sin contexto de aerolínea.
 * Se busca en el texto original, respetando mayúsculas.
 */
export type AliasEmpresas = Readonly<
  Record<string, readonly { patron: RegExp; requiere?: RegExp }[]>
>;

export const ALIAS_EMPRESAS: AliasEmpresas = {
  "AGUAS-A": [{ patron: /Aguas Andinas/ }],
  "ANDINA-B": [{ patron: /Embotelladora Andina|Coca-Cola Andina|Andina-B/ }],
  BCI: [{ patron: /\bBci\b|\bBCI\b|Banco de Crédito e Inversiones/ }],
  BSANTANDER: [{ patron: /Santander[- ]Chile|Banco Santander Chile/ }],
  CAP: [{ patron: /\bCAP\b|Grupo CAP/ }],
  CCU: [{ patron: /\bCCU\b|Cervecerías Unidas/ }],
  CENCOMALLS: [{ patron: /Cenco ?Malls/i }],
  CENCOSUD: [{ patron: /Cencosud/ }],
  CHILE: [{ patron: /Banco de Chile/ }],
  CMPC: [{ patron: /\bCMPC\b/ }],
  COLBUN: [{ patron: /Colbún|Colbun/ }],
  CONCHATORO: [{ patron: /Concha y Toro/ }],
  COPEC: [{ patron: /\bCopec\b|\bCOPEC\b/ }],
  ECL: [{ patron: /\bEngie\b/ }],
  ENELAM: [{ patron: /Enel Am[ée]ricas/ }],
  ENELCHILE: [{ patron: /Enel Chile|Enel Distribución|Enel Generación/ }],
  ENTEL: [{ patron: /\bEntel\b/ }],
  FALABELLA: [{ patron: /Falabella/ }],
  IAM: [{ patron: /Inversiones Aguas Metropolitanas/ }],
  ILC: [{ patron: /\bILC\b|Inversiones La Construcción/ }],
  ITAUCL: [{ patron: /Itaú Chile|Banco Itaú|Itaú Corpbanca/ }],
  LTM: [
    { patron: /LATAM Airlines|Latam Airlines/ },
    {
      patron: /\bLatam\b|\bLATAM\b/,
      requiere: /aerol[íi]nea|vuelos?|pasajeros|aviones|aeropuerto|tráfico aéreo/i,
    },
  ],
  MALLPLAZA: [{ patron: /Mallplaza|Mall Plaza/ }],
  PAMPA: [{ patron: /Pampa Calichera|Pampa Investments/ }],
  PARAUCO: [{ patron: /Parque Arauco/ }],
  QUINENCO: [{ patron: /Quiñenco|Quinenco/ }],
  RIPLEY: [{ patron: /Ripley/ }],
  SALFACORP: [{ patron: /Salfacorp|SalfaCorp/ }],
  SMU: [{ patron: /\bSMU\b|Unimarc/ }],
  "SQM-B": [{ patron: /\bSQM\b|Soquimich/ }],
  VAPORES: [{ patron: /Sudamericana de Vapores|\bCSAV\b|\bVapores\b/ }],
};

export const FUENTES_NOTICIAS_USA: readonly FuenteNoticias[] = [
  {
    id: "cnbc",
    nombre: "CNBC",
    nombreCorto: "CNBC",
    url: "https://www.cnbc.com/id/100003114/device/rss/rss.html",
  },
  {
    id: "cnbc-resultados",
    nombre: "CNBC Earnings",
    nombreCorto: "CNBC Earnings",
    url: "https://www.cnbc.com/id/15839135/device/rss/rss.html",
  },
  {
    id: "marketwatch",
    nombre: "MarketWatch",
    nombreCorto: "MarketWatch",
    url: "https://feeds.content.dowjones.io/public/rss/mw_topstories",
  },
];

const TEMAS_USA: typeof TEMAS_RELEVANTES = [
  {
    nombre: "resultados",
    patron: /\b(earnings|revenue|profits?|sales|guidance|forecast|quarter(ly)?|outlook)\b/,
  },
  { nombre: "dividendos", patron: /\b(dividends?|buybacks?)\b/ },
  {
    nombre: "compra, venta o fusión",
    patron: /\b(merger|acquir\w+|acquisition|takeover|to buy|spin-?off)\b/,
  },
  { nombre: "financiamiento", patron: /\b(ipo|share sale|bond sale|stock offering)\b/ },
  {
    nombre: "regulador o tribunales",
    patron: /\b(sec|ftc|doj|fda|antitrust|lawsuit|sues|sued|fined|probe|recalls?|hearing)\b/,
  },
  { nombre: "gobierno corporativo", patron: /\b(ceo|cfo|steps down|resigns|board)\b/ },
  { nombre: "analistas", patron: /\b(upgrades?|downgrades?|price target)\b/ },
  { nombre: "operación", patron: /\b(strike|layoffs|outage|cyberattack|hack)\b/ },
];

/** Los bancos aparecen como analistas de otras empresas: solo cuentan si la noticia es de ellos. */
const banco = (nombre: string) =>
  new RegExp(
    `(?:${nombre})(?:['’]s)? (?:earnings|profit|revenue|results|CEO|shares|stock|dividend|to buy|to acquire|cuts|fined)`,
  );

/** Nombres que no sirven tal cual para buscar en un titular. */
const ALIAS_PROPIOS_USA: Record<string, RegExp> = {
  GOOGL: /\bAlphabet\b|\bGoogle\b/,
  META: /\bMeta\b/,
  LLY: /\bEli Lilly\b|\bLilly\b/,
  "BRK.B": /\bBerkshire\b/,
  UNH: /UnitedHealth/,
  GILD: /\bGilead\b/,
  ABT: /\bAbbott\b/,
  ANET: /\bArista\b/,
  JNJ: /Johnson & Johnson|\bJ&J\b/,
  MU: /\bMicron\b/,
  V: /\bVisa(?:['’]s)? (?:earnings|profit|shares|stock|results|CEO)|Visa and Mastercard/,
  XOM: /\bExxon/,
  KO: /Coca-Cola/,
  PG: /Procter|\bP&G\b/,
  GE: /\bGE Aerospace\b/,
  DE: /\bDeere\b/,
  DIS: /\bDisney\b/,
  HD: /Home Depot/,
  MCD: /McDonald['’]s/,
  LOW: /\bLowe['’]s\b/,
  MRK: /\bMerck\b/,
  TMUS: /T-Mobile/,
  T: /\bAT&T\b/,
  PGR: /Progressive Corp/,
  ADP: /Automatic Data Processing|\bADP (?:shares|stock)/,
  AMD: /\bAMD\b|Advanced Micro/,
  JPM: banco("JPMorgan(?: Chase)?"),
  BAC: banco("Bank of America|BofA"),
  MS: banco("Morgan Stanley"),
  GS: banco("Goldman(?: Sachs)?"),
  WFC: banco("Wells Fargo"),
  C: banco("Citigroup|Citi"),
  SCHW: banco("(?:Charles )?Schwab"),
};

const escapar = (texto: string) => texto.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const ALIAS_USA: AliasEmpresas = Object.fromEntries(
  UNIVERSO_USA.map((e) => [
    e.ticker,
    [{ patron: ALIAS_PROPIOS_USA[e.ticker] ?? new RegExp(`\\b${escapar(e.nombreCorto)}\\b`) }],
  ]),
);

/** Cómo se eligen y etiquetan las noticias de un mercado. */
export interface ReglasNoticias {
  alias: AliasEmpresas;
  temas: typeof TEMAS_RELEVANTES;
  /** Buscar empresas solo en el titular (los resúmenes en inglés nombran muchas de pasada). */
  soloTitular: boolean;
}

export const NOTICIAS: Record<
  MercadoId,
  { fuentes: readonly FuenteNoticias[]; reglas: ReglasNoticias; nota: string }
> = {
  chile: {
    fuentes: FUENTES_NOTICIAS_CHILE,
    reglas: { alias: ALIAS_EMPRESAS, temas: TEMAS_RELEVANTES, soloTitular: false },
    nota: "Titulares de Diario Financiero, La Tercera Pulso y Cooperativa",
  },
  internacional: {
    fuentes: FUENTES_NOTICIAS_USA,
    reglas: { alias: ALIAS_USA, temas: TEMAS_USA, soloTitular: true },
    nota: "Titulares en inglés de CNBC y MarketWatch",
  },
};
