import { cacheLife } from "next/cache";
import { DEFINICIONES } from "@/config/definiciones";
import { SIMBOLO_USD_CLP } from "@/config/fuentes";
import { MERCADO_IDS } from "@/config/mercados";
import { SIMBOLO_TASA_USA, TPM } from "@/config/tasas";
import type { RetornosSemanales } from "@/lib/calculos/analisis-inversiones";
import { valorAsOf } from "@/lib/calculos/retornos";
import { fechaEnZona } from "@/lib/providers/reparacion";
import { claveInversion } from "@/lib/inversiones";
import type { Punto, Sesion } from "@/types/mercado";
import { mapearConLimite, obtenerFundamentales, obtenerSerie } from "./series";

/** Casi 3 años: dos para elegir una mezcla y uno para probarla. */
const SEMANAS = 150;
/** El precio de la semana tiene que ser de esa misma semana (de lunes a viernes). */
const MAX_DIAS = 4;
/** S&P 500 con dividendos, igual que las acciones. */
const SIMBOLO_SP500 = "^SP500TR";

/** Los últimos `cantidad` viernes anteriores a `hoy`, del más antiguo al más reciente. */
export function viernesAnteriores(hoy: string, cantidad: number): string[] {
  const dia = new Date(`${hoy}T00:00:00Z`);
  do dia.setUTCDate(dia.getUTCDate() - 1);
  while (dia.getUTCDay() !== 5);
  return Array.from({ length: cantidad }, (_, i) =>
    new Date(dia.getTime() - (cantidad - 1 - i) * 7 * 86_400_000).toISOString().slice(0, 10),
  );
}

const promedio = (v: readonly number[]) =>
  Number((v.reduce((s, x) => s + x, 0) / v.length).toFixed(4));

/** Retorno de viernes a viernes; `null` si en alguna de las dos semanas no hubo precio. */
export function retornosEntre(fechas: readonly string[], puntos: readonly Punto[]) {
  const precios = fechas.map((f) => valorAsOf(puntos, f, MAX_DIAS));
  return precios.slice(1).map((p, i) => {
    const anterior = precios[i];
    return p && anterior ? Number((p / anterior - 1).toFixed(4)) : null;
  });
}

const puntos = (sesiones: readonly Sesion[], conVolumen: boolean): Punto[] =>
  sesiones
    .filter((s) => !conVolumen || s.volumen > 0)
    .map((s) => ({ fecha: s.fecha, valor: s.cierreAjustado }));

/**
 * Índice según capitalización: cada semana pesa lo que valía entonces cada empresa (su tamaño de hoy
 * llevado atrás con su precio). Con los tamaños de hoy, las que más subieron inflarían el resultado.
 */
export function indicePonderado(
  series: readonly (readonly (number | null)[])[],
  capitalizaciones: readonly (number | null)[],
): (number | null)[] {
  const tamaños = series.map((s, i) => {
    let tamaño = capitalizaciones[i] ?? 0;
    return s.map((_, k) => (tamaño /= 1 + (s[s.length - 1 - k] ?? 0))).reverse();
  });
  return (series[0] ?? []).map((_, k) => {
    let suma = 0;
    let total = 0;
    series.forEach((s, i) => {
      const r = s[k];
      const peso = tamaños[i]![k];
      if (r == null || !peso) return;
      suma += r * peso;
      total += peso;
    });
    return total > 0 ? Number((suma / total).toFixed(4)) : null;
  });
}

export async function obtenerRetornosSemanales(): Promise<RetornosSemanales> {
  "use cache: remote";
  // Solo cambian una vez por semana.
  cacheLife({ stale: 3600, revalidate: 12 * 3600, expire: 14 * 24 * 3600 });
  const hoy = fechaEnZona(Date.now() / 1000, "America/Santiago");
  const fechas = viernesAnteriores(hoy, SEMANAS + 1);
  const retornosDe = async (simbolo: string, conVolumen: boolean) =>
    retornosEntre(fechas, puntos((await obtenerSerie(simbolo, "5y")).sesiones, conVolumen));

  // Sin el dólar o un índice no hay cálculo posible: el error evita guardar un resultado a medias.
  const [dolar, sp500, letras, capitalizaciones] = await Promise.all([
    retornosDe(SIMBOLO_USD_CLP, false),
    retornosDe(SIMBOLO_SP500, false),
    obtenerSerie(SIMBOLO_TASA_USA, "5y"),
    obtenerFundamentales(DEFINICIONES.chile.universo.map((e) => e.simboloYahoo)),
  ]);
  const acciones: RetornosSemanales["acciones"] = {};
  for (const mercado of MERCADO_IDS) {
    const { universo, concurrencia } = DEFINICIONES[mercado];
    const series = await mapearConLimite(universo, concurrencia, (e) =>
      retornosDe(e.simboloYahoo, true).catch(() => null),
    );
    if (series.filter((s) => s === null).length > universo.length / 4) {
      throw new Error("La fuente no entregó la historia de muchas acciones");
    }
    universo.forEach((e, i) => {
      const serie = series[i];
      if (serie) acciones[claveInversion(mercado, e.ticker)] = serie;
    });
  }
  const chilenas = DEFINICIONES.chile.universo.filter(
    (e) => acciones[claveInversion("chile", e.ticker)],
  );
  return {
    hasta: fechas.at(-1)!,
    dolar,
    mercados: {
      // Yahoo no tiene historia del MSCI IPSA (D22): se arma con sus acciones.
      chile: indicePonderado(
        chilenas.map((e) => acciones[claveInversion("chile", e.ticker)]!),
        chilenas.map(
          (e) => capitalizaciones.find((c) => c.simbolo === e.simboloYahoo)?.capitalizacion ?? null,
        ),
      ),
      internacional: sp500,
    },
    tasas: {
      chile: promedio(fechas.flatMap((f) => TPM.findLast((t) => t.desde <= f)?.tasa ?? [])),
      internacional: promedio(
        letras.sesiones.filter((s) => s.fecha >= fechas[0]!).map((s) => s.cierre / 100),
      ),
    },
    acciones,
  };
}
