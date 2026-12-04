/** Contratos de futuros que muestra /futuros. Todos respondieron en Yahoo el 2026-12-03. */
export interface Futuro {
  simbolo: string;
  nombre: string;
  detalle: string;
  grupo: "Bolsa de EE.UU." | "Materias primas";
  unidad: "puntos" | "USD";
  decimales: number;
}

export const FUTUROS: readonly Futuro[] = [
  {
    simbolo: "ES=F",
    nombre: "S&P 500",
    detalle: "Las 500 mayores empresas",
    grupo: "Bolsa de EE.UU.",
    unidad: "puntos",
    decimales: 2,
  },
  {
    simbolo: "NQ=F",
    nombre: "Nasdaq 100",
    detalle: "Las grandes tecnológicas",
    grupo: "Bolsa de EE.UU.",
    unidad: "puntos",
    decimales: 2,
  },
  {
    simbolo: "YM=F",
    nombre: "Dow Jones",
    detalle: "30 empresas industriales",
    grupo: "Bolsa de EE.UU.",
    unidad: "puntos",
    decimales: 0,
  },
  {
    simbolo: "RTY=F",
    nombre: "Russell 2000",
    detalle: "Empresas más chicas",
    grupo: "Bolsa de EE.UU.",
    unidad: "puntos",
    decimales: 2,
  },
  {
    simbolo: "HG=F",
    nombre: "Cobre",
    detalle: "US$ por libra",
    grupo: "Materias primas",
    unidad: "USD",
    decimales: 4,
  },
  {
    simbolo: "CL=F",
    nombre: "Petróleo WTI",
    detalle: "US$ por barril",
    grupo: "Materias primas",
    unidad: "USD",
    decimales: 2,
  },
  {
    simbolo: "BZ=F",
    nombre: "Petróleo Brent",
    detalle: "US$ por barril",
    grupo: "Materias primas",
    unidad: "USD",
    decimales: 2,
  },
  {
    simbolo: "GC=F",
    nombre: "Oro",
    detalle: "US$ por onza",
    grupo: "Materias primas",
    unidad: "USD",
    decimales: 2,
  },
  {
    simbolo: "SI=F",
    nombre: "Plata",
    detalle: "US$ por onza",
    grupo: "Materias primas",
    unidad: "USD",
    decimales: 2,
  },
];

/**
 * Tecnológicas que se siguen en /futuros con el precio de la propia acción, también antes de abrir y
 * después del cierre. CME lista futuros de algunas (`SNVDA=F`…), pero se transan tan poco que su último
 * precio puede tener días, y Anthropic no tiene (verificado el 2026-12-04, ver D37).
 */
export const GRUPO_TECNOLOGICAS = "Tecnológicas";
export const TECNOLOGICAS: readonly string[] = [
  "NVDA",
  "ANT",
  "AMZN",
  "AAPL",
  "MSFT",
  "GOOGL",
  "META",
  "TSLA",
  "AVGO",
  "AMD",
  "MU",
  "SPCX",
];

/** Sin precios nuevos por este tiempo, el mercado de futuros está en pausa (retraso incluido). */
export const MINUTOS_PAUSA_FUTUROS = 30;
