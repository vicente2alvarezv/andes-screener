/**
 * Tasa de Política Monetaria del Banco Central de Chile: el retorno "sin riesgo" en pesos que usa el
 * CAPM. Desde cada fecha rige la tasa indicada. Agregar una línea cuando cambie; revisada el 2026-12-04
 * (la reunión de octubre de 2026 la dejó en 4,5%). La de EE.UU. se pide a Yahoo (`^IRX`).
 */
export const TPM: readonly { desde: string; tasa: number }[] = [
  { desde: "2023-12-20", tasa: 0.0825 },
  { desde: "2024-02-01", tasa: 0.0725 },
  { desde: "2024-04-03", tasa: 0.065 },
  { desde: "2024-05-24", tasa: 0.06 },
  { desde: "2024-06-19", tasa: 0.0575 },
  { desde: "2024-09-04", tasa: 0.055 },
  { desde: "2024-10-18", tasa: 0.0525 },
  { desde: "2024-12-18", tasa: 0.05 },
  { desde: "2025-07-30", tasa: 0.0475 },
  { desde: "2025-12-17", tasa: 0.045 },
];

export const SIMBOLO_TASA_USA = "^IRX";
