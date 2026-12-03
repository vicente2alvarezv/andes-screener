import { NOMBRE_PERIODO, type Periodo } from "@/config/periodos";
import type { FilaVariacion } from "@/lib/datos/filas";
import type { MonedaNativa } from "@/types/mercado";

/**
 * CSV de la tabla para abrir en Excel con configuración chilena: separador `;`, coma decimal y
 * BOM UTF-8 (para que las tildes se vean bien). Las cifras van sin separador de miles.
 */
const SEPARADOR = ";";

function numero(valor: number | null, decimales: number): string {
  if (valor === null || !Number.isFinite(valor)) return "";
  return valor.toFixed(decimales).replace(".", ",");
}

function celda(valor: string): string {
  // Comillas si hace falta; un texto que parte con = + - @ se neutraliza (inyección de fórmulas).
  const seguro = /^[=+\-@]/.test(valor) ? `'${valor}` : valor;
  return /[";\n]/.test(seguro) ? `"${seguro.replace(/"/g, '""')}"` : seguro;
}

export function filasACsv(
  filas: readonly FilaVariacion[],
  periodo: Periodo,
  moneda: MonedaNativa,
): string {
  const encabezado = [
    "Ticker",
    "Nombre",
    "Sector",
    `Precio (${moneda})`,
    `Variación % (${NOMBRE_PERIODO[periodo]})`,
    "Variación aproximada",
    "Sorpresa (σ)",
    "Volumen relativo",
    `Monto transado (${moneda})`,
    `Capitalización (${moneda})`,
    "P/U",
    "Dividend yield %",
    "Mínimo 52 semanas",
    "Máximo 52 semanas",
    "Fecha base",
    "Fecha fin",
  ];
  const lineas = filas.map((f) =>
    [
      celda(f.ticker),
      celda(f.nombre),
      celda(f.sector),
      numero(f.precio, 2),
      numero(f.variacion === null ? null : f.variacion * 100, 2),
      f.variacion === null ? "" : f.aproximada ? "sí" : "no",
      numero(f.sorpresa, 2),
      numero(f.volumenRelativo, 2),
      numero(f.montoTransado, 0),
      numero(f.capitalizacion, 0),
      numero(f.pu, 2),
      numero(f.dividendYield === null ? null : f.dividendYield * 100, 2),
      numero(f.minimo52, 2),
      numero(f.maximo52, 2),
      f.fechaBase ?? "",
      f.fechaFin ?? "",
    ].join(SEPARADOR),
  );
  return "﻿" + [encabezado.map(celda).join(SEPARADOR), ...lineas].join("\r\n") + "\r\n";
}
