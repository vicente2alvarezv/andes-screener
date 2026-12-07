import type { RespuestaMercado } from "@/lib/datos/mercado";
import type { CotizacionHoy } from "@/lib/fondos-vista";

/** Variación de hoy, sector y símbolo de cada acción chilena que Andes cotiza. */
export function cotizacionesDe(mercado: RespuestaMercado): Map<string, CotizacionHoy> {
  return new Map(
    mercado.filas.map((f) => [
      f.ticker,
      {
        nombreCorto: f.nombreCorto,
        sector: f.sector,
        simbolo: f.simbolo,
        variacion: f.variacion,
        aproximada: f.aproximada,
      },
    ]),
  );
}

export const variacionesDe = (cotizaciones: ReadonlyMap<string, CotizacionHoy>) =>
  new Map([...cotizaciones].map(([ticker, c]) => [ticker, c.variacion]));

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
