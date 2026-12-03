import type { Sesion } from "@/types/mercado";

/** Último precio transado y volumen total de un día, armados con barras intradía. */
export interface ResumenIntradia {
  cierre: number;
  volumen: number;
}

/** Barra intradía mínima: instante (segundos Unix), cierre y volumen. */
export interface BarraIntradia {
  t: number;
  cierre: number | null;
  volumen: number | null;
}

const formateadoresPorZona = new Map<string, Intl.DateTimeFormat>();

/**
 * Fecha AAAA-MM-DD de un instante en una zona horaria. Se llama ~90.000 veces por carga y crear un
 * `Intl.DateTimeFormat` es muy caro (4 s en total), así que hay uno por zona (D29).
 */
export function fechaEnZona(segundosUnix: number, zonaHoraria: string): string {
  let formateador = formateadoresPorZona.get(zonaHoraria);
  if (!formateador) {
    // en-CA formatea como AAAA-MM-DD.
    formateador = new Intl.DateTimeFormat("en-CA", {
      timeZone: zonaHoraria,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    formateadoresPorZona.set(zonaHoraria, formateador);
  }
  return formateador.format(segundosUnix * 1000);
}

/** Agrupa barras intradía por fecha de sesión: último cierre no nulo y suma de volumen. */
export function resumirIntradiaPorDia(
  barras: readonly BarraIntradia[],
  zonaHoraria: string,
): Map<string, ResumenIntradia> {
  const porDia = new Map<string, ResumenIntradia>();
  for (const barra of [...barras].sort((a, b) => a.t - b.t)) {
    const fecha = fechaEnZona(barra.t, zonaHoraria);
    const previo = porDia.get(fecha);
    const cierre = barra.cierre != null && barra.cierre > 0 ? barra.cierre : previo?.cierre;
    if (cierre == null) continue;
    porDia.set(fecha, { cierre, volumen: (previo?.volumen ?? 0) + (barra.volumen ?? 0) });
  }
  return porDia;
}

/**
 * Agrega como sesiones aproximadas las fechas que solo existen en los datos intradía (para series
 * sin histórico diario, como el MSCI IPSA en Yahoo). Las fechas ya presentes no se tocan.
 */
export function completarConIntradia(
  sesiones: readonly Sesion[],
  intradia: ReadonlyMap<string, ResumenIntradia>,
): { sesiones: Sesion[]; agregadas: number } {
  const existentes = new Set(sesiones.map((s) => s.fecha));
  const nuevas: Sesion[] = [];
  for (const [fecha, dia] of intradia) {
    if (existentes.has(fecha)) continue;
    nuevas.push({
      fecha,
      cierre: dia.cierre,
      cierreAjustado: dia.cierre,
      volumen: dia.volumen,
      aproximada: true,
    });
  }
  const todas = [...sesiones, ...nuevas].sort((a, b) => a.fecha.localeCompare(b.fecha));
  return { sesiones: todas, agregadas: nuevas.length };
}

/**
 * Desde jul 2026 Yahoo entrega días "congelados" en la serie diaria de Santiago: repite el cierre
 * anterior con volumen 0 aunque hubo transacciones (D22). Cuando hay barras intradía con volumen
 * para ese día, se reemplaza el cierre por el último precio transado y se marca `aproximada`.
 * El factor de ajuste por dividendos de la fecha (ajustado / cierre) se conserva.
 */
export function repararSerieDiaria(
  sesiones: readonly Sesion[],
  intradia: ReadonlyMap<string, ResumenIntradia>,
): { sesiones: Sesion[]; reparadas: number } {
  let reparadas = 0;
  const resultado = sesiones.map((sesion) => {
    const delDia = intradia.get(sesion.fecha);
    if (sesion.volumen > 0 || !delDia || delDia.volumen <= 0) return sesion;
    reparadas++;
    const factor = sesion.cierre > 0 ? sesion.cierreAjustado / sesion.cierre : 1;
    return {
      fecha: sesion.fecha,
      cierre: delDia.cierre,
      cierreAjustado: delDia.cierre * factor,
      volumen: delDia.volumen,
      aproximada: true,
    };
  });
  return { sesiones: resultado, reparadas };
}

/**
 * Cierre de las monedas: el último precio del día según las barras horarias. La serie diaria de Yahoo
 * se aleja más del dólar observado (error típico 0,44 % contra 0,24 %; peor caso 3,5 % contra 1,2 %).
 */
export function usarCierreIntradia(
  sesiones: readonly Sesion[],
  intradia: ReadonlyMap<string, ResumenIntradia>,
): Sesion[] {
  return sesiones.map((s) => {
    const cierre = intradia.get(s.fecha)?.cierre;
    return cierre ? { ...s, cierre, cierreAjustado: cierre } : s;
  });
}
