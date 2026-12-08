import { cacheLife } from "next/cache";
import { valorAsOf } from "@/lib/calculos/retornos";
import { sumarDias } from "@/lib/calculos/series-fondos";
import { obtenerSerie } from "./series";

/** Rentabilidad de un ETF o acción extranjera que tiene un fondo, según Yahoo. */
export interface RentaBolsa {
  simbolo: string;
  moneda: string | null;
  /** Último cierre con dato. */
  fecha: string;
  /** En %, con dividendos (cierre ajustado). */
  tresMeses: number | null;
  unAño: number | null;
}

const cambio = (desde: number | null, hasta: number) =>
  desde ? Number(((hasta / desde - 1) * 100).toFixed(2)) + 0 : null;

/** `null` si Yahoo no conoce el símbolo: se dice que no hay dato, no se inventa. */
export async function obtenerRentaBolsa(simbolo: string): Promise<RentaBolsa | null> {
  "use cache: remote";
  cacheLife({ stale: 3600, revalidate: 24 * 3600, expire: 7 * 24 * 3600 });
  try {
    // "2y": con "1y" el primer día puede quedar justo después de hace un año.
    const serie = await obtenerSerie(simbolo, "2y");
    const puntos = serie.sesiones.map((s) => ({ fecha: s.fecha, valor: s.cierreAjustado }));
    const ultimo = puntos.at(-1);
    if (!ultimo) return null;
    return {
      simbolo,
      moneda: serie.moneda,
      fecha: ultimo.fecha,
      // Hasta 5 días hábiles de tolerancia: si no hay precio cerca de la fecha, no hay cifra.
      tresMeses: cambio(valorAsOf(puntos, sumarDias(ultimo.fecha, -91), 5), ultimo.valor),
      unAño: cambio(valorAsOf(puntos, sumarDias(ultimo.fecha, -365), 5), ultimo.valor),
    };
  } catch (error) {
    console.error("[renta-bolsa]", simbolo, error instanceof Error ? error.message : error);
    return null;
  }
}
