import { cacheLife } from "next/cache";
import { DEFINICIONES } from "@/config/definiciones";
import { SIMBOLO_USD_CLP } from "@/config/fuentes";
import { MERCADO_IDS } from "@/config/mercados";
import type { RetornosSemanales } from "@/lib/calculos/analisis-inversiones";
import { valorAsOf } from "@/lib/calculos/retornos";
import { fechaEnZona } from "@/lib/providers/reparacion";
import { claveInversion } from "@/lib/inversiones";
import type { Punto, Sesion } from "@/types/mercado";
import { mapearConLimite, obtenerFundamentales, obtenerSerie } from "./series";

/** Casi 2 años: lo que alcanza a cubrir completo la historia que se pide a la fuente. */
const SEMANAS = 102;
/** El precio de la semana tiene que ser de esa misma semana (de lunes a viernes). */
const MAX_DIAS = 4;
const SIMBOLO_SP500 = "^GSPC";

/** Los últimos `cantidad` viernes anteriores a `hoy`, del más antiguo al más reciente. */
export function viernesAnteriores(hoy: string, cantidad: number): string[] {
  const dia = new Date(`${hoy}T00:00:00Z`);
  do dia.setUTCDate(dia.getUTCDate() - 1);
  while (dia.getUTCDay() !== 5);
  return Array.from({ length: cantidad }, (_, i) =>
    new Date(dia.getTime() - (cantidad - 1 - i) * 7 * 86_400_000).toISOString().slice(0, 10),
  );
}

/** Retorno de viernes a viernes; `null` si en alguna de las dos semanas no hubo precio. */
export function retornosEntre(fechas: readonly string[], puntos: readonly Punto[]) {
  const precios = fechas.map((f) => valorAsOf(puntos, f, MAX_DIAS));
  return precios.slice(1).map((p, i) => {
    const anterior = precios[i];
    return p && anterior ? Number((p / anterior - 1).toFixed(5)) : null;
  });
}

const puntos = (sesiones: readonly Sesion[], conVolumen: boolean): Punto[] =>
  sesiones
    .filter((s) => !conVolumen || s.volumen > 0)
    .map((s) => ({ fecha: s.fecha, valor: s.cierreAjustado }));

/** Promedio de los retornos de cada semana según la capitalización de las acciones con dato. */
export function indicePonderado(
  series: readonly (readonly (number | null)[])[],
  pesos: readonly (number | null)[],
): (number | null)[] {
  return (series[0] ?? []).map((_, k) => {
    let suma = 0;
    let total = 0;
    series.forEach((s, i) => {
      const r = s[k];
      const peso = pesos[i];
      if (r == null || !peso) return;
      suma += r * peso;
      total += peso;
    });
    return total > 0 ? Number((suma / total).toFixed(5)) : null;
  });
}

export async function obtenerRetornosSemanales(): Promise<RetornosSemanales> {
  "use cache: remote";
  // Solo cambian una vez por semana.
  cacheLife({ stale: 3600, revalidate: 12 * 3600, expire: 14 * 24 * 3600 });
  const hoy = fechaEnZona(Date.now() / 1000, "America/Santiago");
  const fechas = viernesAnteriores(hoy, SEMANAS + 1);
  const retornosDe = async (simbolo: string, conVolumen: boolean) =>
    retornosEntre(fechas, puntos((await obtenerSerie(simbolo, "2y")).sesiones, conVolumen));

  // Sin el dólar o un índice no hay cálculo posible: el error evita guardar un resultado a medias.
  const [dolar, sp500, capitalizaciones] = await Promise.all([
    retornosDe(SIMBOLO_USD_CLP, false),
    retornosDe(SIMBOLO_SP500, false),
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
    acciones,
  };
}
