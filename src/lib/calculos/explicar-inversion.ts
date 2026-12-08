import { describirInversion, nombreEmisor } from "./deuda";
import type { InversionFondo } from "./fondos";

/**
 * Qué es cada inversión de un fondo, en palabras simples. Sale solo de lo que informa la CMF (tipo,
 * emisor, vencimiento, moneda, clasificación) y del nombre del ETF; nada se supone. Pura.
 */

export type OrigenRentabilidad =
  { tipo: "fondo"; run: string } | { tipo: "bolsa"; simbolo: string } | null;

export interface Explicacion {
  titulo: string;
  /** Una línea bajo la inversión: qué es. */
  resumen: string;
  /** Párrafos de la ficha. */
  parrafos: string[];
  /** Datos de la cartera (vencimiento, moneda…). */
  datos: { etiqueta: string; valor: string }[];
  /** De dónde sacar su rentabilidad real; `null` si no hay fuente gratuita. */
  rentabilidad: OrigenRentabilidad;
  /** Por qué no se muestra rentabilidad, si no hay. */
  sinRentabilidad: string | null;
}

const SIN_PRECIO =
  "No hay un precio diario público y gratuito de este instrumento, así que no mostramos su rentabilidad por separado. Lo que rinde ya está dentro de la rentabilidad del fondo.";

const PAISES: Record<string, string> = {
  CL: "Chile",
  US: "Estados Unidos",
  MX: "México",
  BR: "Brasil",
  PE: "Perú",
  CO: "Colombia",
  AR: "Argentina",
  IE: "Irlanda",
  LU: "Luxemburgo",
  KR: "Corea del Sur",
  GB: "Reino Unido",
  KY: "Islas Caimán",
  PA: "Panamá",
};
const pais = (codigo: string) => PAISES[codigo] ?? codigo;

/** Bolsa del código estilo Bloomberg → sufijo de Yahoo. Las que Yahoo no cubre no están. */
const SUFIJO_BOLSA: Record<string, string> = {
  US: "",
  LN: ".L",
  NA: ".AS",
  GY: ".DE",
  GR: ".DE",
  FP: ".PA",
  IM: ".MI",
  SW: ".SW",
  SM: ".MC",
  BZ: ".SA",
  MM: ".MX",
  CN: ".TO",
  HK: ".HK",
  JT: ".T",
};

/** "EWT US" → "EWT"; "CEMA LN Equity" → "CEMA.L"; `null` si no es un código de bolsa conocido. */
export function simboloBolsa(nemotecnico: string): string | null {
  const [ticker, bolsa] = nemotecnico.trim().toUpperCase().split(/\s+/);
  if (!ticker || !bolsa || !/^[A-Z0-9.]{1,8}$/.test(ticker)) return null;
  const sufijo = SUFIJO_BOLSA[bolsa];
  return sufijo === undefined ? null : `${ticker}${sufijo}`;
}

/** Qué sigue un ETF, según su nombre. Solo frases seguras; si nada calza, `null`. */
const OBJETIVOS: [RegExp, string][] = [
  [/S&P ?500|S P 500|SP500/, "las 500 empresas más grandes de Estados Unidos"],
  [/NASDAQ/, "las empresas del Nasdaq, la mayoría tecnológicas"],
  [/TREASURY|TREAS|TESORO/, "bonos del Tesoro de Estados Unidos"],
  [/AGGREGATE|AGG\b/, "bonos de Estados Unidos de buena clasificación, del gobierno y de empresas"],
  [/HIGH YIELD|HY\b/, "bonos de empresas con más riesgo, que pagan más interés"],
  [/CORP/, "bonos de empresas"],
  [/SHORT DUR/, "bonos de corto plazo"],
  [/GOLD|ORO/, "el precio del oro"],
  [/ACWI|MSCI WORLD|GLOBAL EQ|WORLD EQ/, "acciones de todo el mundo"],
  [/EM ASIA|ASIA/, "acciones de Asia"],
  [/EM\b|EMERGING|EMERGENTE|EM IMI/, "acciones de países emergentes"],
  [/TAIWAN/, "acciones de Taiwán"],
  [/KOREA|COREA/, "acciones de Corea del Sur"],
  [/CHINA/, "acciones de China"],
  [/JAPAN|JAPON/, "acciones de Japón"],
  [/INDIA/, "acciones de India"],
  [/BRAZIL|BRASIL/, "acciones de Brasil"],
  [/MEXICO/, "acciones de México"],
  [/LATIN|LATAM/, "acciones de América Latina"],
  [/EUROPE|EMU|EURO/, "acciones de Europa"],
];

export function objetivoEtf(nombre: string): string | null {
  const n = nombre.toUpperCase();
  return OBJETIVOS.find(([patron]) => patron.test(n))?.[1] ?? null;
}

const QUE_ES_DEUDA: Record<string, string> = {
  BTU: "Es deuda del Estado de Chile, emitida por la Tesorería: paga intereses y devuelve el capital al vencer.",
  BTP: "Es deuda del Estado de Chile, emitida por la Tesorería: paga intereses y devuelve el capital al vencer.",
  BCU: "Es deuda del Banco Central de Chile.",
  PDBC: "Es un pagaré de corto plazo del Banco Central de Chile: se compra bajo su valor y al vencer paga el monto completo.",
  BB: "Es un bono que emite un banco para financiarse: paga intereses y devuelve el capital al vencer.",
  BU: "Es un bono subordinado de un banco: si el banco quebrara, se paga después de otras deudas, por eso suele pagar más interés.",
  LH: "Es una letra hipotecaria: la emite un banco y la respaldan créditos para comprar viviendas.",
  BH: "Es un bono hipotecario: lo emite un banco y lo respaldan créditos para comprar viviendas.",
  DPC: "Es un depósito a plazo en un banco: el banco devuelve el monto con intereses en la fecha pactada.",
  DPL: "Es un depósito a plazo en un banco: el banco devuelve el monto con intereses en la fecha pactada.",
  BE: "Es un bono que emite una empresa para financiarse: paga intereses y devuelve el capital al vencer.",
  PE: "Es un efecto de comercio: deuda de corto plazo (menos de un año) de una empresa.",
  BS: "Es un bono securitizado: lo respaldan pagos futuros, como cuotas de créditos o arriendos.",
  BNEE: "Es un bono que una empresa chilena emitió en el extranjero, normalmente en dólares.",
  BBNEE: "Es un bono que un banco chileno emitió en el extranjero, normalmente en dólares.",
  BEC: "Es un bono que el Estado de Chile emitió en el extranjero, en dólares.",
};

const RESUMEN_DEUDA: Record<string, string> = {
  BTU: "Deuda del Estado de Chile, en UF",
  BTP: "Deuda del Estado de Chile, en pesos",
  BCU: "Deuda del Banco Central, en UF",
  PDBC: "Deuda de corto plazo del Banco Central",
  BB: "Bono de un banco",
  BU: "Bono subordinado de un banco",
  LH: "Deuda de un banco respaldada por hipotecas",
  BH: "Deuda de un banco respaldada por hipotecas",
  DPC: "Depósito a plazo en un banco",
  DPL: "Depósito a plazo en un banco",
  BE: "Bono de una empresa",
  PE: "Deuda de corto plazo de una empresa",
  BS: "Bono respaldado por pagos futuros",
  BNEE: "Bono de una empresa chilena en el exterior",
  BBNEE: "Bono de un banco chileno en el exterior",
  BEC: "Bono del Estado de Chile en dólares",
};

const CLASIFICACION: Record<string, string> = {
  AAA: "AAA: la clasificación más alta de largo plazo; riesgo muy bajo de no pago.",
  AA: "AA: muy alta capacidad de pago.",
  A: "A: buena capacidad de pago, algo más sensible a la economía.",
  BBB: "BBB: capacidad de pago suficiente, más sensible a la economía.",
  "N-1": "N-1: la clasificación más alta de corto plazo.",
};

function explicarDeudaNacional(i: InversionFondo): Explicacion {
  const { titulo, detalle } = describirInversion(i);
  const deuda = i.deuda!;
  const emisor = nombreEmisor(deuda.rutEmisor);
  const datos: Explicacion["datos"] = [];
  if (emisor) datos.push({ etiqueta: "Emisor", valor: emisor });
  if (deuda.vencimiento)
    datos.push({ etiqueta: "Vence", valor: detalle[0]!.replace("vence ", "") });
  if (deuda.unidad) {
    datos.push({
      etiqueta: "Moneda",
      valor: deuda.unidad === "UF" ? "UF" : deuda.unidad === "$$" ? "Pesos" : "Dólares u otra",
    });
  }
  datos.push({
    etiqueta: "Clasificación",
    valor: deuda.clasificacion ?? "No se clasifica (Estado)",
  });
  const parrafos = [QUE_ES_DEUDA[i.tipo] ?? "Es un instrumento de deuda."];
  if (deuda.unidad === "UF") {
    parrafos.push("Está en UF: su valor se reajusta con la inflación.");
  }
  const significado = deuda.clasificacion
    ? (CLASIFICACION[deuda.clasificacion] ??
      `${deuda.clasificacion}: clasificación más baja; más riesgo de no pago.`)
    : null;
  if (significado) parrafos.push(`Clasificación ${significado}`);
  return {
    titulo,
    resumen: RESUMEN_DEUDA[i.tipo] ?? "Instrumento de deuda",
    parrafos,
    datos,
    rentabilidad: null,
    sinRentabilidad: SIN_PRECIO,
  };
}

/** Explicación de una inversión que no es una acción que Andes ya cotiza. */
export function explicarInversion(
  i: InversionFondo,
  nombreFondo?: (run: string) => string | null,
): Explicacion {
  if (i.deuda) return explicarDeudaNacional(i);
  const nombre = i.nombre ?? i.nemotecnico;

  // Cuotas de otro fondo chileno: la CMF trae su RUN.
  if ((i.tipo === "CFM" || i.tipo === "CFI") && i.idEmisor) {
    const otro = nombreFondo?.(i.idEmisor) ?? null;
    const clase = i.tipo === "CFM" ? "fondo mutuo" : "fondo de inversión";
    return {
      titulo: otro ?? `Cuotas de un ${clase} chileno`,
      resumen: `Cuotas de otro ${clase} chileno${otro ? "" : ` (RUN ${i.idEmisor})`}`,
      parrafos: [
        `Este fondo invierte una parte en cuotas de otro ${clase} chileno${otro ? `: ${otro}` : ""}. Lo que rinda ese fondo se refleja aquí según su peso.`,
      ],
      datos: [{ etiqueta: "RUN", valor: i.idEmisor }],
      rentabilidad: i.tipo === "CFM" ? { tipo: "fondo", run: i.idEmisor } : null,
      sinRentabilidad:
        i.tipo === "CFM" ? null : "Los fondos de inversión no están en el comparador de la AAFM.",
    };
  }

  // ETF y fondos extranjeros.
  if (["ETFA", "ETFB", "ETFC", "CFME", "CFIE"].includes(i.tipo)) {
    const esEtf = i.tipo.startsWith("ETF");
    const objetivo = objetivoEtf(nombre);
    const simbolo = simboloBolsa(i.nemotecnico);
    const deBonos = i.tipo === "ETFB";
    const parrafos = esEtf
      ? [
          "Un ETF es un fondo que se compra y vende en la bolsa como una acción. Casi siempre busca replicar un índice: sube y baja con él.",
          objetivo
            ? `Por su nombre, este sigue ${objetivo}.`
            : `Es un ETF de ${deBonos ? "bonos" : "acciones"}; su nombre no dice qué índice sigue.`,
        ]
      : [
          `Es un fondo extranjero (${pais(i.pais)}): el fondo chileno le entrega una parte de su dinero para que lo invierta.`,
          objetivo ? `Por su nombre, invierte en ${objetivo}.` : "",
        ].filter(Boolean);
    return {
      titulo: nombre,
      resumen: esEtf
        ? `ETF${objetivo ? ` que sigue ${objetivo}` : ` de ${deBonos ? "bonos" : "acciones"}`}`
        : `Fondo extranjero${objetivo ? ` que invierte en ${objetivo}` : ` (${pais(i.pais)})`}`,
      parrafos,
      datos: [
        { etiqueta: "Código", valor: i.nemotecnico },
        { etiqueta: "País del fondo", valor: pais(i.pais) },
      ],
      rentabilidad: simbolo ? { tipo: "bolsa", simbolo } : null,
      sinRentabilidad: simbolo
        ? null
        : "Este fondo no se transa en una bolsa con datos gratuitos, así que no mostramos su rentabilidad.",
    };
  }

  // Acciones extranjeras que Andes no cotiza.
  if (["ACE", "ADR", "ACC"].includes(i.tipo)) {
    // Las chilenas vienen con el nemotécnico de la Bolsa de Santiago ("AGUAS-A").
    const simbolo =
      i.tipo === "ACC" && /^[A-Z0-9-]+$/.test(i.nemotecnico)
        ? `${i.nemotecnico}.SN`
        : simboloBolsa(i.nemotecnico);
    return {
      titulo: nombre,
      resumen: `Acción de una empresa de ${pais(i.pais)}`,
      parrafos: [
        `Es una acción de ${nombre}, empresa de ${pais(i.pais)}.${i.tipo === "ADR" ? " Se compra en EE.UU. como ADR: un certificado que representa acciones de la empresa." : ""}`,
      ],
      datos: [
        { etiqueta: "Código", valor: i.nemotecnico },
        { etiqueta: "País", valor: pais(i.pais) },
      ],
      rentabilidad: simbolo ? { tipo: "bolsa", simbolo } : null,
      sinRentabilidad: simbolo ? null : SIN_PRECIO,
    };
  }

  // Deuda extranjera.
  if (i.grupo === "bonos" || i.grupo === "depositos") {
    const gobierno = /TESORO|TREASURY|GOBIERNO|REPUBLIC|REPUBLICA/i.test(nombre);
    return {
      titulo: nombre,
      resumen: gobierno
        ? `Bono de un gobierno extranjero (${pais(i.pais)})`
        : `Bono de ${nombre} en el extranjero`,
      parrafos: [
        gobierno
          ? `Es deuda de un gobierno extranjero (${pais(i.pais)}): paga intereses y devuelve el capital al vencer.`
          : `Es un bono de ${nombre} (${pais(i.pais)}), emitido fuera de Chile, normalmente en dólares: paga intereses y devuelve el capital al vencer.`,
      ],
      datos: [
        { etiqueta: "Código", valor: i.nemotecnico },
        { etiqueta: "País", valor: pais(i.pais) },
      ],
      rentabilidad: null,
      sinRentabilidad: SIN_PRECIO,
    };
  }

  return {
    titulo: nombre,
    resumen: "Otro tipo de inversión",
    parrafos: ["La cartera de la CMF no detalla más sobre esta inversión."],
    datos: [{ etiqueta: "Código", valor: i.nemotecnico }],
    rentabilidad: null,
    sinRentabilidad: SIN_PRECIO,
  };
}
