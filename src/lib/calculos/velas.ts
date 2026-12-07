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

export interface OpcionesVelas {
  /**
   * Descartar la apertura cuando coincide con el máximo o el mínimo del día. En la Bolsa de
   * Santiago, Yahoo entrega casi siempre la apertura igual al mínimo (53 de 60 sesiones de SQM-B
   * hasta el 2026-12-07; la primera barra de 5 minutos muestra otra apertura). Con ese dato las
   * velas salían verdes aunque la acción bajara: mejor solo el cierre que una vela falsa (D43).
   */
  descartarAperturaEnExtremo?: boolean;
}

/** La apertura está pegada al máximo o al mínimo: en Santiago, casi siempre un error de la fuente. */
export const aperturaEnExtremo = (s: Sesion) =>
  s.apertura !== undefined && (s.apertura === s.minimo || s.apertura === s.maximo);

/**
 * Lleva apertura, máximo y mínimo a la misma escala que el cierre ajustado: así un dividendo o un
 * split no aparece como un salto entre velas.
 */
export function velasAjustadas(
  sesiones: readonly Sesion[],
  { descartarAperturaEnExtremo = false }: OpcionesVelas = {},
): Vela[] {
  return sesiones.map((s) => {
    const factor = s.cierre > 0 ? s.cierreAjustado / s.cierre : 1;
    const sinBarra = descartarAperturaEnExtremo && aperturaEnExtremo(s);
    const ajustar = (v: number | undefined) =>
      v === undefined || sinBarra ? null : redondear(v * factor);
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
