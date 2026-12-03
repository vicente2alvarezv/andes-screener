export const PERIODOS = ["1D", "1S", "1M", "3M", "YTD", "1A"] as const;
export type Periodo = (typeof PERIODOS)[number];

export const PERIODO_POR_DEFECTO: Periodo = "1D";

/** Nombre completo, para lectores de pantalla y tooltips. */
export const NOMBRE_PERIODO: Record<Periodo, string> = {
  "1D": "1 día",
  "1S": "1 semana",
  "1M": "1 mes",
  "3M": "3 meses",
  YTD: "En lo que va del año",
  "1A": "1 año",
};

export function esPeriodo(valor: unknown): valor is Periodo {
  return typeof valor === "string" && (PERIODOS as readonly string[]).includes(valor);
}
