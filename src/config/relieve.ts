import type { SeccionId } from "./mercados";

/** Nombres más cortos para los bloques chicos del plato. En EE.UU. se usa el ticker. */
export const NOMBRE_BREVE: Readonly<Record<string, string>> = {
  "AGUAS-A": "Aguas",
  "ANDINA-B": "Andina",
  BSANTANDER: "Santander",
  CENCOMALLS: "Cenco M.",
  CHILE: "B. Chile",
  CONCHATORO: "Concha",
  ENELAM: "Enel Am.",
  ENELCHILE: "Enel Ch.",
  PARAUCO: "Parauco",
  SALFACORP: "Salfa",
  VAPORES: "Vapores",
  "ES=F": "S&P",
  "NQ=F": "Nasdaq",
  "YM=F": "Dow",
  "RTY=F": "Russell",
  "CL=F": "WTI",
  "BZ=F": "Brent",
  GOOGL: "Google",
};

/** Nombres más cortos de los sectores que no siempre caben en la franja del plato. */
export const SECTOR_BREVE: Readonly<Record<string, string>> = {
  Comunicaciones: "Comunic.",
  Conglomerados: "Conglom.",
  "Consumo Discrecional": "C. discrecional",
  "Energía y Utilities": "Energía",
  Industrial: "Indust.",
  Inmobiliario: "Inmob.",
  Materiales: "Material.",
  "Servicios Básicos": "Servicios",
  Telecomunicaciones: "Telecom",
};

interface TextosRelieve {
  /** De quién habla el titular: "La bolsa chilena sube 0,91% hoy". */
  sujeto: { largo: string; corto: string };
  /** Pista con el mercado completo y con un sector elegido. */
  tocarGrupo: string;
  tocarPieza: string;
  /** Botón impreso sobre cada bloque. */
  verPieza: string;
}

export const TEXTOS_RELIEVE: Record<SeccionId, TextosRelieve> = {
  chile: {
    sujeto: { largo: "La bolsa chilena", corto: "Chile" },
    tocarGrupo: "Toca un sector para acercarte",
    tocarPieza: "Toca una empresa para verla",
    verPieza: "Ver acción",
  },
  internacional: {
    sujeto: { largo: "Wall Street", corto: "Wall Street" },
    tocarGrupo: "Toca un sector para acercarte",
    tocarPieza: "Toca una empresa para verla",
    verPieza: "Ver acción",
  },
  futuros: {
    sujeto: { largo: "El futuro del S&P 500", corto: "El S&P 500" },
    tocarGrupo: "Toca un grupo para acercarte",
    tocarPieza: "Toca un bloque para verlo",
    verPieza: "Ver precio",
  },
};
