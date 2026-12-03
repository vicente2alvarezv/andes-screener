import { cacheLife } from "next/cache";
import { calcularVariacionDesde } from "@/lib/calculos/variaciones";
import { fechaEnZona } from "@/lib/providers/reparacion";
import { obtenerDolarObservado } from "@/lib/providers/sii";
import type { Punto } from "@/types/mercado";
import { obtenerSerie } from "./series";

export const DIAS_DOLAR = 90;

export interface HistoriaDolar {
  observado: Punto[];
  /** Variación del cobre y del dólar global en la misma ventana; `null` si la fuente falló. */
  cobre: number | null;
  dolarGlobal: number | null;
}

async function cambioDesde(simbolo: string, desde: string): Promise<number | null> {
  try {
    const r = calcularVariacionDesde((await obtenerSerie(simbolo, "2y")).sesiones, desde);
    return r.ok ? r.variacion : null;
  } catch {
    return null;
  }
}

/** Dólar observado oficial de los últimos 90 días, con lo que hicieron el cobre y el DXY. */
export async function obtenerHistoriaDolar(): Promise<HistoriaDolar> {
  "use cache: remote";
  cacheLife({ stale: 300, revalidate: 1800, expire: 7 * 24 * 3600 });
  const ahora = Date.now() / 1000;
  const hoy = fechaEnZona(ahora, "America/Santiago");
  const desde = fechaEnZona(ahora - DIAS_DOLAR * 86_400, "America/Santiago");
  const observado = (await obtenerDolarObservado(Number(hoy.slice(0, 4))))
    .filter((s) => s.fecha >= desde && s.fecha <= hoy)
    .map((s) => ({ fecha: s.fecha, valor: s.cierre }));
  const [cobre, dolarGlobal] = await Promise.all([
    cambioDesde("HG=F", desde),
    cambioDesde("DX-Y.NYB", desde),
  ]);
  return { observado, cobre, dolarGlobal };
}
