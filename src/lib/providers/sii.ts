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
  tiempoMaximoMs: 8000,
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

const EsquemaValorUf = z.object({
  fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  // Rango amplio pero acotado: cualquier cosa fuera de él es un error de lectura, no una UF.
  valor: z.number().min(10_000).max(200_000),
});

/** "41.446,78" → 41446.78 */
function leerNumeroChileno(texto: string): number {
  return Number(texto.replace(/\./g, "").replace(",", "."));
}

/** Lee los valores diarios de la tabla del SII de un año. Pura: recibe el HTML. */
export function leerTablaUf(html: string, año: number): Sesion[] {
  const sesiones: Sesion[] = [];
  const bloques = html.split(/id=['"]mes_/).slice(1);
  for (const bloque of bloques) {
    const nombreMes = bloque.match(/^([a-z]+)/)?.[1];
    const mes = nombreMes ? MESES[nombreMes] : undefined;
    if (!mes) continue;
    const celdas = bloque.matchAll(
      /<strong>\s*(\d{1,2})\s*<\/strong>\s*<\/th>\s*<td[^>]*>\s*([\d.]+,\d+)\s*<\/td>/g,
    );
    for (const [, dia, valor] of celdas) {
      const fecha = `${año}-${String(mes).padStart(2, "0")}-${dia!.padStart(2, "0")}`;
      const validado = EsquemaValorUf.safeParse({ fecha, valor: leerNumeroChileno(valor!) });
      if (!validado.success) continue;
      const v = validado.data.valor;
      sesiones.push({ fecha, cierre: v, cierreAjustado: v, volumen: 0 });
    }
  }
  return sesiones.sort((a, b) => a.fecha.localeCompare(b.fecha));
}

async function pedirAño(año: number): Promise<Sesion[]> {
  let respuesta: Response;
  try {
    respuesta = await fetch(FUENTE_SII.url(año), {
      headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" },
      signal: AbortSignal.timeout(FUENTE_SII.tiempoMaximoMs),
    });
  } catch (error) {
    throw new ErrorFuente(FUENTE_SII.nombre, "UF", `sin respuesta (${String(error)})`);
  }
  if (!respuesta.ok) throw new ErrorFuente(FUENTE_SII.nombre, "UF", `HTTP ${respuesta.status}`);
  return leerTablaUf(await respuesta.text(), año);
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
