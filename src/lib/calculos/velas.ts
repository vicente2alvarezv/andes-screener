import type { Sesion } from "@/types/mercado";

/** Una vela diaria ajustada por dividendos y splits. Sin apertura, máximo y mínimo: solo cierre. */
export interface Vela {
  fecha: string;
  apertura: number | null;
  maximo: number | null;
  minimo: number | null;
  cierre: number;
  volumen: number;
  /** El cierre salió de barras intradía (ver D22). */
  aproximada: boolean;
}

const redondear = (v: number) => Number(v.toPrecision(8));

/**
 * Lleva apertura, máximo y mínimo a la misma escala que el cierre ajustado: así un dividendo o un
 * split no aparece como un salto entre velas.
 */
export function velasAjustadas(sesiones: readonly Sesion[]): Vela[] {
  return sesiones.map((s) => {
    const factor = s.cierre > 0 ? s.cierreAjustado / s.cierre : 1;
    const ajustar = (v: number | undefined) => (v === undefined ? null : redondear(v * factor));
    return {
      fecha: s.fecha,
      apertura: ajustar(s.apertura),
      maximo: ajustar(s.maximo),
      minimo: ajustar(s.minimo),
      cierre: redondear(s.cierreAjustado),
      volumen: s.volumen,
      aproximada: s.aproximada ?? false,
    };
  });
}
