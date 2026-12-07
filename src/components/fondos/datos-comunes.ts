import type { PeriodoFondo } from "@/config/fondos";
import { PERIODOS } from "@/config/periodos";
import type { RespuestaMercado } from "@/lib/datos/mercado";
import type { CotizacionHoy } from "@/lib/fondos-vista";

/**
 * Variación en cada periodo, sector y símbolo de cada acción chilena que Andes cotiza. La de hoy
 * sale de la tabla; las demás, del plato, que ya trae todos los periodos y los 6 meses.
 */
export function cotizacionesDe(mercado: RespuestaMercado): Map<string, CotizacionHoy> {
  const piezas = new Map(mercado.plato.piezas.map((p) => [p.id, p]));
  const enPlato = (ticker: string, periodo: (typeof PERIODOS)[number]) =>
    piezas.get(ticker)?.variacion[PERIODOS.indexOf(periodo)] ?? null;
  return new Map(
    mercado.filas.map((f) => {
      const porPeriodo: Record<PeriodoFondo, number | null> = {
        "1D": f.variacion,
        "1S": enPlato(f.ticker, "1S"),
        "1M": enPlato(f.ticker, "1M"),
        "3M": enPlato(f.ticker, "3M"),
        "6M": piezas.get(f.ticker)?.seisMeses ?? null,
        "1A": enPlato(f.ticker, "1A"),
      };
      return [
        f.ticker,
        {
          nombreCorto: f.nombreCorto,
          sector: f.sector,
          simbolo: f.simbolo,
          variacion: f.variacion,
          aproximada: f.aproximada,
          porPeriodo,
        },
      ];
    }),
  );
}

export const variacionesDe = (
  cotizaciones: ReadonlyMap<string, CotizacionHoy>,
  periodo: PeriodoFondo = "1D",
) => new Map([...cotizaciones].map(([ticker, c]) => [ticker, c.porPeriodo[periodo]]));

/** "2026-11" → "30 de noviembre de 2026": la cartera es la del cierre de ese mes. */
export function cierreDeMes(periodo: string): string {
  const [año, mes] = periodo.split("-").map(Number);
  const ultimo = new Date(Date.UTC(año!, mes!, 0));
  return ultimo.toLocaleDateString("es-CL", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}
