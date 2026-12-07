import type { DiaSerie, PeriodoRentabilidad } from "@/lib/providers/aafm";

/** Periodos que se pueden ver en el gráfico de un fondo (los mismos del ranking). */
export const PERIODOS_GRAFICO = [
  "mes",
  "tresMeses",
  "seisMeses",
  "unAño",
] as const satisfies readonly PeriodoRentabilidad[];
export type PeriodoGrafico = (typeof PERIODOS_GRAFICO)[number];

const MESES_ATRAS: Record<Exclude<PeriodoGrafico, "mes">, number> = {
  tresMeses: 3,
  seisMeses: 6,
  unAño: 12,
};

const iso = (d: Date) => d.toISOString().slice(0, 10);

/**
 * Día desde el que se mide cada periodo, terminando en `fecha`: el mes parte del último día del
 * mes anterior; 3, 6 y 12 meses, del mismo día de entonces (o el último del mes, si no existe:
 * 31 ago menos 6 meses es 28 feb).
 */
export function inicioPeriodo(fecha: string, periodo: PeriodoGrafico): string {
  const [año, mes, dia] = fecha.split("-").map(Number) as [number, number, number];
  if (periodo === "mes") return iso(new Date(Date.UTC(año, mes - 1, 0)));
  const atras = MESES_ATRAS[periodo];
  const ultimoDia = new Date(Date.UTC(año, mes - 1 - atras + 1, 0)).getUTCDate();
  return iso(new Date(Date.UTC(año, mes - 1 - atras, Math.min(dia, ultimoDia))));
}

export interface PuntoAcumulado {
  fecha: string;
  /** % acumulado desde el inicio (1,5 = +1,5 %). */
  acumulado: number;
}

export interface CurvaRentabilidad {
  puntos: PuntoAcumulado[];
  /** El fondo (o su serie) no existía al inicio del periodo: la curva parte después. */
  incompleta: boolean;
}

/**
 * Rentabilidad acumulada desde `desde`: el valor cuota de cada día sobre el del día base, por los
 * dividendos repartidos en medio (cada factor de reparto una vez). El día base es el último con
 * dato hasta `desde`; si la serie es más nueva, su primer día. Es la misma cuenta de la AAFM.
 */
export function curvaDesde(dias: readonly DiaSerie[], desde: string): CurvaRentabilidad {
  const anteriores = dias.filter((d) => d.fecha <= desde);
  const incompleta = anteriores.length === 0;
  const base = incompleta ? dias[0] : anteriores.at(-1);
  if (!base) return { puntos: [], incompleta };
  const puntos: PuntoAcumulado[] = [{ fecha: base.fecha, acumulado: 0 }];
  let repartos = 1;
  for (const d of dias) {
    if (d.fecha <= base.fecha) continue;
    repartos *= d.factorReparto;
    const acumulado = ((d.valorCuota / base.valorCuota) * repartos - 1) * 100;
    puntos.push({ fecha: d.fecha, acumulado: Number(acumulado.toFixed(4)) });
  }
  return { puntos, incompleta };
}
