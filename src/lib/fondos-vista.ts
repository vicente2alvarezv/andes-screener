import { PERIODOS_FONDO, UMBRAL_DIFERENCIA_PP, type PeriodoFondo } from "@/config/fondos";
import type { PesoAccion } from "@/lib/calculos/fondos";
import { colorCelda, intensidad, mezclarColor } from "@/lib/calculos/heatmap";
import { formatearNumero, formatearVariacion } from "@/lib/format";

/** Una acción dentro del mapa de un fondo, ya con su color y su etiqueta. */
export interface CeldaPeso {
  ticker: string;
  grupo: string;
  /** % del fondo: el tamaño del bloque. */
  peso: number;
  color: string;
  etiqueta: string;
  descripcion: string;
  /** Símbolo de Yahoo si Andes la cotiza: el bloque abre la ficha de la acción. */
  simbolo: string | null;
}

/** Lo que Andes sabe hoy de una acción chilena. */
export interface CotizacionHoy {
  nombreCorto: string;
  sector: string;
  simbolo: string;
  /** Variación del día como fracción; `null` sin dato. */
  variacion: number | null;
  aproximada: boolean;
  /** Variación en cada periodo del mapa del fondo (la de hoy es `variacion`). */
  porPeriodo: Record<PeriodoFondo, number | null>;
}

/** Grupo de las acciones que Andes no cotiza (fuera del MSCI IPSA). */
export const GRUPO_SIN_COTIZAR = "Otras acciones";

const SIGLAS = new Set([
  "ETF",
  "IPSA",
  "MSCI",
  "BCI",
  "BICE",
  "BCH",
  "USA",
  "UF",
  "ESG",
  "AGF",
  "BTG",
  "LV",
  "HMC",
  "MBI",
  "CMB",
  "BBVA",
  "SC",
  "SURA",
  "CLP",
  "USD",
  "FM",
  "II",
  "III",
  "IV",
]);
const MENORES = new Set(["de", "del", "y", "en", "la", "las", "el", "los", "a", "para", "con"]);

/** "FONDO MUTUO BICE CHILE ACTIVO" → "BICE Chile Activo". */
export function nombreFondoVisible(nombre: string): string {
  return nombre
    .replace(/^FONDO MUTUO\s+/i, "")
    .trim()
    .split(/\s+/)
    .map((palabra, i) => {
      const mayus = palabra.toUpperCase();
      if (SIGLAS.has(mayus)) return mayus;
      const minus = palabra.toLowerCase();
      if (i > 0 && MENORES.has(minus)) return minus;
      return minus.charAt(0).toUpperCase() + minus.slice(1);
    })
    .join(" ");
}

/** "ITAU ADMINISTRADORA GENERAL DE FONDOS S.A." → "Itau". */
export function administradoraCorta(administradora: string | undefined): string | null {
  if (!administradora) return null;
  const corta = administradora
    .replace(/ADMINISTRADORA GENERAL DE FONDOS|ADMINISTRADORA DE FONDOS( MUTUOS)?/gi, " ")
    .replace(/(^|\s)S\.?\s?A\.?(?=\s|$)/gi, " ")
    .replace(/[.,]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return nombreFondoVisible(corta || administradora);
}

function descripcionBase(ticker: string, porcentaje: number, cotizacion?: CotizacionHoy) {
  const nombre = cotizacion ? `${cotizacion.nombreCorto} (${ticker})` : ticker;
  return `${nombre}: ${formatearNumero(porcentaje, 2, 2)}% del fondo`;
}

/** Celdas del mapa con la variación de un periodo (mismos colores y escala que el mapa del mercado). */
export function celdasPeriodo(
  acciones: readonly PesoAccion[],
  cotizaciones: ReadonlyMap<string, CotizacionHoy>,
  periodo: PeriodoFondo,
): CeldaPeso[] {
  const definicion = PERIODOS_FONDO.find((p) => p.id === periodo)!;
  return acciones.map(({ ticker, porcentaje }) => {
    const c = cotizaciones.get(ticker);
    const v = c?.porPeriodo[periodo] ?? null;
    // Solo el cierre de hoy puede venir aproximado (D22).
    const aproximada = periodo === "1D" && Boolean(c?.aproximada);
    const etiqueta = v === null ? "—" : `${aproximada ? "≈" : ""}${formatearVariacion(v)}`;
    return {
      ticker,
      grupo: c?.sector ?? GRUPO_SIN_COTIZAR,
      peso: porcentaje,
      color: colorCelda(v === null ? null : intensidad(v, definicion.umbral)),
      etiqueta,
      descripcion: `${descripcionBase(ticker, porcentaje, c)}. ${definicion.nombre}: ${v === null ? "sin dato" : etiqueta}`,
      simbolo: c?.simbolo ?? null,
    };
  });
}

/** Celdas con la variación de hoy (las miniaturas de la galería). */
export const celdasHoy = (
  acciones: readonly PesoAccion[],
  cotizaciones: ReadonlyMap<string, CotizacionHoy>,
) => celdasPeriodo(acciones, cotizaciones, "1D");

/** "+1,2 pp" / "−0,4 pp": diferencia de peso en puntos porcentuales. */
export function formatearPuntos(fraccion: number): string {
  const pp = fraccion * 100;
  const signo = pp > 0.05 ? "+" : pp < -0.05 ? "−" : "";
  return `${signo}${formatearNumero(Math.abs(pp), 1, 1)} pp`;
}

/** Celdas pintadas por cuánto más (azul) o menos (ocre) pesa cada acción que en el índice. */
export function celdasContraIndice(
  acciones: readonly PesoAccion[],
  pesosFondo: ReadonlyMap<string, number>,
  pesosIndice: ReadonlyMap<string, number>,
  cotizaciones: ReadonlyMap<string, CotizacionHoy>,
): CeldaPeso[] {
  return acciones.map(({ ticker, porcentaje }) => {
    const c = cotizaciones.get(ticker);
    const diferencia = (pesosFondo.get(ticker) ?? 0) - (pesosIndice.get(ticker) ?? 0);
    const k = Math.round(Math.min(1, Math.abs(diferencia * 100) / UMBRAL_DIFERENCIA_PP) * 100);
    return {
      ticker,
      grupo: c?.sector ?? GRUPO_SIN_COTIZAR,
      peso: porcentaje,
      color: mezclarColor(diferencia >= 0 ? "var(--fondo-sobre)" : "var(--fondo-bajo)", k),
      etiqueta: formatearPuntos(diferencia),
      descripcion: `${descripcionBase(ticker, porcentaje, c)}. Frente al IPSA: ${formatearPuntos(diferencia)}`,
      simbolo: c?.simbolo ?? null,
    };
  });
}
