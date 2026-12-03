/**
 * Universo de acciones chilenas: los 31 emisores del MSCI IPSA anunciados por la Bolsa de Santiago
 * para el 1 sep 2026 (única novedad: Pampa Investments, ex Oro Blanco). Cada símbolo se probó en
 * Yahoo Finance el 2026-12-03 y respondió con cotización de ese día.
 *
 * Pendiente: confirmar si la revisión trimestral de MSCI vigente desde el 1 dic 2026 cambió la
 * nómina. Al pasar a Supabase (tabla `empresas`) esta lista se vuelve el dato inicial editable.
 */
export const SECTORES_CHILE = [
  "Financiero",
  "Retail",
  "Energía y Utilities",
  "Materias Primas",
  "Consumo",
  "Transporte",
  "Inmobiliario",
  "Telecomunicaciones",
  "Industrial",
  "Conglomerados",
] as const;
export type SectorChile = (typeof SECTORES_CHILE)[number];

export interface EmpresaChile {
  /** Nemotécnico en la Bolsa de Santiago. */
  ticker: string;
  simboloYahoo: string;
  nombre: string;
  nombreCorto: string;
  sector: SectorChile;
}

export const VERIFICACION_UNIVERSO_CHILE = {
  fecha: "2026-12-03",
  fuentes: [
    "https://chocale.cl/2026/08/los-cambios-que-se-vienen-en-el-ipsa-estas-son-las-31-empresas-que-formaran-parte-del-indice/",
    "https://www.cnnchile.com/negocios/msci-ipsa-suma-pampa-investments-llega-a-31-acciones/",
  ],
} as const;

export const UNIVERSO_CHILE: readonly EmpresaChile[] = [
  {
    ticker: "AGUAS-A",
    simboloYahoo: "AGUAS-A.SN",
    nombre: "Aguas Andinas S.A.",
    nombreCorto: "Aguas Andinas",
    sector: "Energía y Utilities",
  },
  {
    ticker: "ANDINA-B",
    simboloYahoo: "ANDINA-B.SN",
    nombre: "Embotelladora Andina S.A. Serie B",
    nombreCorto: "Andina",
    sector: "Consumo",
  },
  {
    ticker: "BCI",
    simboloYahoo: "BCI.SN",
    nombre: "Banco de Crédito e Inversiones",
    nombreCorto: "BCI",
    sector: "Financiero",
  },
  {
    ticker: "BSANTANDER",
    simboloYahoo: "BSANTANDER.SN",
    nombre: "Banco Santander-Chile",
    nombreCorto: "Santander",
    sector: "Financiero",
  },
  {
    ticker: "CAP",
    simboloYahoo: "CAP.SN",
    nombre: "CAP S.A.",
    nombreCorto: "CAP",
    sector: "Materias Primas",
  },
  {
    ticker: "CCU",
    simboloYahoo: "CCU.SN",
    nombre: "Compañía Cervecerías Unidas S.A.",
    nombreCorto: "CCU",
    sector: "Consumo",
  },
  {
    ticker: "CENCOMALLS",
    simboloYahoo: "CENCOMALLS.SN",
    nombre: "Cencosud Shopping S.A.",
    nombreCorto: "Cencosud Shopping",
    sector: "Inmobiliario",
  },
  {
    ticker: "CENCOSUD",
    simboloYahoo: "CENCOSUD.SN",
    nombre: "Cencosud S.A.",
    nombreCorto: "Cencosud",
    sector: "Retail",
  },
  {
    ticker: "CHILE",
    simboloYahoo: "CHILE.SN",
    nombre: "Banco de Chile",
    nombreCorto: "Banco de Chile",
    sector: "Financiero",
  },
  {
    ticker: "CMPC",
    simboloYahoo: "CMPC.SN",
    nombre: "Empresas CMPC S.A.",
    nombreCorto: "CMPC",
    sector: "Materias Primas",
  },
  {
    ticker: "COLBUN",
    simboloYahoo: "COLBUN.SN",
    nombre: "Colbún S.A.",
    nombreCorto: "Colbún",
    sector: "Energía y Utilities",
  },
  {
    ticker: "CONCHATORO",
    simboloYahoo: "CONCHATORO.SN",
    nombre: "Viña Concha y Toro S.A.",
    nombreCorto: "Concha y Toro",
    sector: "Consumo",
  },
  {
    ticker: "COPEC",
    simboloYahoo: "COPEC.SN",
    nombre: "Empresas Copec S.A.",
    nombreCorto: "Copec",
    sector: "Energía y Utilities",
  },
  {
    ticker: "ECL",
    simboloYahoo: "ECL.SN",
    nombre: "Engie Energía Chile S.A.",
    nombreCorto: "Engie",
    sector: "Energía y Utilities",
  },
  {
    ticker: "ENELAM",
    simboloYahoo: "ENELAM.SN",
    nombre: "Enel Américas S.A.",
    nombreCorto: "Enel Américas",
    sector: "Energía y Utilities",
  },
  {
    ticker: "ENELCHILE",
    simboloYahoo: "ENELCHILE.SN",
    nombre: "Enel Chile S.A.",
    nombreCorto: "Enel Chile",
    sector: "Energía y Utilities",
  },
  {
    ticker: "ENTEL",
    simboloYahoo: "ENTEL.SN",
    nombre: "Empresa Nacional de Telecomunicaciones S.A.",
    nombreCorto: "Entel",
    sector: "Telecomunicaciones",
  },
  {
    ticker: "FALABELLA",
    simboloYahoo: "FALABELLA.SN",
    nombre: "Falabella S.A.",
    nombreCorto: "Falabella",
    sector: "Retail",
  },
  {
    ticker: "IAM",
    simboloYahoo: "IAM.SN",
    nombre: "Inversiones Aguas Metropolitanas S.A.",
    nombreCorto: "IAM",
    sector: "Energía y Utilities",
  },
  {
    ticker: "ILC",
    simboloYahoo: "ILC.SN",
    nombre: "Inversiones La Construcción S.A.",
    nombreCorto: "ILC",
    sector: "Financiero",
  },
  {
    ticker: "ITAUCL",
    simboloYahoo: "ITAUCL.SN",
    nombre: "Banco Itaú Chile",
    nombreCorto: "Itaú",
    sector: "Financiero",
  },
  {
    ticker: "LTM",
    simboloYahoo: "LTM.SN",
    nombre: "LATAM Airlines Group S.A.",
    nombreCorto: "LATAM",
    sector: "Transporte",
  },
  {
    ticker: "MALLPLAZA",
    simboloYahoo: "MALLPLAZA.SN",
    nombre: "Plaza S.A.",
    nombreCorto: "Mallplaza",
    sector: "Inmobiliario",
  },
  {
    ticker: "PAMPA",
    simboloYahoo: "PAMPA.SN",
    nombre: "Pampa Investments S.A.",
    nombreCorto: "Pampa",
    sector: "Materias Primas",
  },
  {
    ticker: "PARAUCO",
    simboloYahoo: "PARAUCO.SN",
    nombre: "Parque Arauco S.A.",
    nombreCorto: "Parque Arauco",
    sector: "Inmobiliario",
  },
  {
    ticker: "QUINENCO",
    simboloYahoo: "QUINENCO.SN",
    nombre: "Quiñenco S.A.",
    nombreCorto: "Quiñenco",
    sector: "Conglomerados",
  },
  {
    ticker: "RIPLEY",
    simboloYahoo: "RIPLEY.SN",
    nombre: "Ripley Corp S.A.",
    nombreCorto: "Ripley",
    sector: "Retail",
  },
  {
    ticker: "SALFACORP",
    simboloYahoo: "SALFACORP.SN",
    nombre: "SalfaCorp S.A.",
    nombreCorto: "SalfaCorp",
    sector: "Industrial",
  },
  {
    ticker: "SMU",
    simboloYahoo: "SMU.SN",
    nombre: "SMU S.A.",
    nombreCorto: "SMU",
    sector: "Retail",
  },
  {
    ticker: "SQM-B",
    simboloYahoo: "SQM-B.SN",
    nombre: "Sociedad Química y Minera de Chile S.A. Serie B",
    nombreCorto: "SQM",
    sector: "Materias Primas",
  },
  {
    ticker: "VAPORES",
    simboloYahoo: "VAPORES.SN",
    nombre: "Compañía Sud Americana de Vapores S.A.",
    nombreCorto: "Vapores",
    sector: "Transporte",
  },
];
