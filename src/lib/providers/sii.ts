import { z } from "zod";
import type { Sesion } from "@/types/mercado";
import { ErrorFuente, type SerieDiaria } from "./tipos";

/**
 * UF desde la tabla anual que publica el Servicio de Impuestos Internos
 * (`sii.cl/valores_y_fechas/uf/ufAAAA.htm`). Es una fuente oficial y pública, sin API key. La
 * tabla incluye días futuros ya conocidos (la UF se fija hasta el día 9 del mes siguiente): quien
 * la use debe cortarla en la fecha de hoy.
 */
export const FUENTE_SII = {
  nombre: "SII",
  url: (año: number) => `https://www.sii.cl/valores_y_fechas/uf/uf${año}.htm`,
  urlDolar: (año: number) => `https://www.sii.cl/valores_y_fechas/dolar/dolar${año}.htm`,
  tiempoMaximoMs: 5000,
} as const;

const MESES: Record<string, number> = {
  enero: 1,
  febrero: 2,
  marzo: 3,
  abril: 4,
  mayo: 5,
  junio: 6,
  julio: 7,
  agosto: 8,
  septiembre: 9,
  octubre: 10,
  noviembre: 11,
  diciembre: 12,
};

/** Rangos amplios pero acotados: cualquier valor fuera de ellos es un error de lectura. */
const RANGO_UF = [10_000, 200_000] as const;
const RANGO_DOLAR = [300, 3_000] as const;

/** La tabla de la UF usa "41.446,78" y la del dólar observado, "1017.17". */
function leerNumeroSii(texto: string): number {
  return Number(texto.includes(",") ? texto.replace(/\./g, "").replace(",", ".") : texto);
}

export const leerTablaUf = (html: string, año: number) => leerTabla(html, año, RANGO_UF);
export const leerTablaDolar = (html: string, año: number) => leerTabla(html, año, RANGO_DOLAR);

/** Lee los valores diarios de una tabla anual del SII. Pura: recibe el HTML. */
function leerTabla(
  html: string,
  año: number,
  [minimo, maximo]: readonly [number, number],
): Sesion[] {
  const esquema = z.object({ fecha: z.iso.date(), valor: z.number().min(minimo).max(maximo) });
  const sesiones: Sesion[] = [];
  const bloques = html.split(/id=['"]mes_/).slice(1);
  for (const bloque of bloques) {
    const nombreMes = bloque.match(/^([a-z]+)/)?.[1];
    const mes = nombreMes ? MESES[nombreMes] : undefined;
    if (!mes) continue;
    const celdas = bloque.matchAll(
      /<strong>\s*(\d{1,2})\s*<\/strong>\s*<\/th>\s*<td[^>]*>\s*(\d[\d.,]*)\s*<\/td>/g,
    );
    for (const [, dia, valor] of celdas) {
      const fecha = `${año}-${String(mes).padStart(2, "0")}-${dia!.padStart(2, "0")}`;
      const validado = esquema.safeParse({ fecha, valor: leerNumeroSii(valor!) });
      if (!validado.success) continue;
      const v = validado.data.valor;
      sesiones.push({ fecha, cierre: v, cierreAjustado: v, volumen: 0 });
    }
  }
  return sesiones.sort((a, b) => a.fecha.localeCompare(b.fecha));
}

async function pedirPagina(url: string, dato: string): Promise<string> {
  let respuesta: Response;
  try {
    respuesta = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" },
      signal: AbortSignal.timeout(FUENTE_SII.tiempoMaximoMs),
    });
  } catch (error) {
    throw new ErrorFuente(FUENTE_SII.nombre, dato, `sin respuesta (${String(error)})`);
  }
  if (!respuesta.ok) throw new ErrorFuente(FUENTE_SII.nombre, dato, `HTTP ${respuesta.status}`);
  return respuesta.text();
}

const pedirAño = async (año: number) =>
  leerTablaUf(await pedirPagina(FUENTE_SII.url(año), "UF"), año);

/**
 * Dólar observado oficial del año en curso y el anterior. El SII lo publica con uno o dos días de
 * desfase y no trae fines de semana ni feriados.
 */
export async function obtenerDolarObservado(añoActual: number): Promise<Sesion[]> {
  const pedir = async (año: number) =>
    leerTablaDolar(await pedirPagina(FUENTE_SII.urlDolar(año), "dólar"), año);
  const [anterior, actual] = await Promise.all([
    pedir(añoActual - 1).catch(() => [] as Sesion[]),
    pedir(añoActual),
  ]);
  return [...anterior, ...actual];
}

/**
 * UF del año en curso y del anterior (para YTD y 1A). Si falla el año anterior, la serie sigue
 * con el año en curso; si falla el año en curso, no hay UF.
 */
export async function obtenerSerieUf(añoActual: number): Promise<SerieDiaria> {
  const [anterior, actual] = await Promise.all([
    pedirAño(añoActual - 1).catch(() => [] as Sesion[]),
    pedirAño(añoActual),
  ]);
  if (actual.length === 0) throw new ErrorFuente(FUENTE_SII.nombre, "UF", "tabla sin valores");
  return {
    simbolo: "UF",
    moneda: "CLP",
    zonaHoraria: "America/Santiago",
    sesiones: [...anterior, ...actual],
    sesionesAproximadas: 0,
    ultimoPrecio: null,
    horaUltimoPrecio: null,
    consultadoEn: new Date().toISOString(),
  };
}

/** Corta la serie en `hoy` (AAAA-MM-DD): la tabla trae días futuros ya fijados. */
export function ufHasta(serie: SerieDiaria, hoy: string): SerieDiaria {
  const sesiones = serie.sesiones.filter((s) => s.fecha <= hoy);
  const ultima = sesiones.at(-1);
  return { ...serie, sesiones, ultimoPrecio: ultima?.cierre ?? null };
}
