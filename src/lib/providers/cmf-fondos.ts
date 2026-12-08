import { z } from "zod";
import { ErrorFuente } from "./tipos";

/**
 * Cartera mensual de los fondos mutuos que publica la CMF (Circular 1333). Pública, gratuita y sin
 * clave. Un archivo trae las inversiones nacionales (`NACI`) y otro las extranjeras (`EXTR`) de todos
 * los fondos, separados por `;` y en UTF-8. Cada mes se publica a inicios del mes siguiente (D44).
 */
export const FUENTE_CMF_FONDOS = {
  nombre: "CMF",
  url: "https://www.cmfchile.cl/institucional/estadisticas/ffm_download.php",
  /** Página pública de la estadística, para citar la fuente. */
  urlPublica: "https://www.cmfchile.cl/institucional/estadisticas/ffm_cartera.php",
  urlListado:
    "https://www.cmfchile.cl/institucional/mercados/consulta.php?mercado=V&Estado=VI&entidad=RGFMU",
  tiempoMaximoMs: 25_000,
} as const;

export type ArchivoCartera = "NACI" | "EXTR";

export const TIPOS_INSTRUMENTO = ["acciones", "bonos", "depositos", "fondos", "otros"] as const;
export type GrupoInstrumento = (typeof TIPOS_INSTRUMENTO)[number];

/**
 * Códigos de tipo de instrumento de la Circular 1333, agrupados. Lo que no está aquí va a `otros`:
 * mejor un grupo genérico que adivinar.
 */
const GRUPOS: Record<string, GrupoInstrumento> = {
  // Acciones nacionales, extranjeras y ADR.
  ACC: "acciones",
  ACE: "acciones",
  ADR: "acciones",
  // Bonos, letras hipotecarias, pagarés de empresas y del Banco Central.
  BB: "bonos",
  BE: "bonos",
  BU: "bonos",
  BS: "bonos",
  BH: "bonos",
  BR: "bonos",
  BCU: "bonos",
  BEC: "bonos",
  BVL: "bonos",
  BTP: "bonos",
  BTU: "bonos",
  BNEE: "bonos",
  BBNEE: "bonos",
  LH: "bonos",
  PE: "bonos",
  PDBC: "bonos",
  BEE: "bonos",
  BBFE: "bonos",
  BEBCE: "bonos",
  PEBCE: "bonos",
  // Depósitos a plazo. (DPSA no es un depósito: son opciones de suscripción de acciones, como
  // "SOCOVESA-OSA"; quedan en `otros`.)
  DPC: "depositos",
  DPL: "depositos",
  // Cuotas de otros fondos y ETF.
  CFM: "fondos",
  CFI: "fondos",
  CFME: "fondos",
  CFIE: "fondos",
  ETFA: "fondos",
  ETFB: "fondos",
  ETFC: "fondos",
};

export const grupoDeTipo = (tipo: string): GrupoInstrumento => GRUPOS[tipo] ?? "otros";

/** Una fila del archivo: una inversión de un fondo. */
export interface FilaCartera {
  run: string;
  nombreFondo: string;
  nemotecnico: string;
  /** Nombre del emisor; solo viene en el archivo de inversiones extranjeras. */
  emisor: string | null;
  tipo: string;
  /** País del emisor (ISO de dos letras). Un ETF irlandés puede invertir en Asia. */
  pais: string;
  /** Porcentaje sobre el activo del fondo (12,8 = 12,8 %). */
  porcentaje: number;
  archivo: ArchivoCartera;
  /** Datos de deuda que solo trae el archivo nacional; `null` en acciones, cuotas y extranjeras. */
  deuda?: DatosDeuda | null;
  /**
   * Identificador del emisor en el archivo nacional: el RUT, o el RUN del fondo si es una cuota de
   * otro fondo chileno ("CFMBICBMEK" trae 8475).
   */
  idEmisor?: string;
}

/** Lo que la CMF informa de un bono o depósito nacional. */
export interface DatosDeuda {
  /** RUT sin dígito verificador del emisor ("60805000" es la Tesorería). */
  rutEmisor: string;
  /** "2030-09-01". */
  vencimiento: string | null;
  /** "UF", "$$" (pesos), "PROM" (dólares)… */
  unidad: string | null;
  /** "AAA", "AA", "N-1"… o `null` si no aplica (deuda del Estado). */
  clasificacion: string | null;
}

/** "01/09/2030" → "2030-09-01"; `null` si no es una fecha. */
function fechaCmf(texto: string | undefined): string | null {
  const m = texto?.trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : null;
}

/** Columnas de deuda del archivo nacional (encabezados FFM_6010211, 6010700, 6010900 y 6011112). */
function deudaNacional(c: string[]): DatosDeuda | null {
  const vencimiento = fechaCmf(c[7]);
  if (!vencimiento) return null;
  const clasificacion = c[9]?.trim() ?? "";
  return {
    rutEmisor: c[3]?.trim() ?? "",
    vencimiento,
    unidad: c[12]?.trim() || null,
    clasificacion: clasificacion && clasificacion !== "NA" ? clasificacion : null,
  };
}

const EsquemaFila = z.object({
  run: z.string().regex(/^\d{3,6}$/),
  nombreFondo: z.string().trim().min(1),
  nemotecnico: z.string().trim().min(1),
  emisor: z.string().trim().min(1).nullable(),
  tipo: z
    .string()
    .trim()
    .regex(/^[A-Z]{2,6}$/),
  pais: z
    .string()
    .trim()
    .regex(/^[A-Z]{2}$/),
  porcentaje: z.number().min(-100).max(100),
  archivo: z.enum(["NACI", "EXTR"]),
});

/** Columnas de cada archivo (la primera fila es el encabezado con los códigos de la circular). */
const COLUMNAS: Record<
  ArchivoCartera,
  { total: number; tipo: number; pais: number; emisor: number | null }
> = {
  NACI: { total: 25, tipo: 6, pais: 5, emisor: null },
  EXTR: { total: 24, tipo: 5, pais: 4, emisor: 3 },
};

/** Proporción de filas ilegibles desde la que el archivo se considera roto y no se usa. */
const MAX_FILAS_MALAS = 0.02;

/**
 * Lee un archivo de cartera ya decodificado. Pura. Descarta filas que no cumplen el esquema; si son
 * muchas, el formato cambió y es mejor fallar que mostrar carteras a medias.
 */
export function leerCartera(texto: string, archivo: ArchivoCartera): FilaCartera[] {
  const columnas = COLUMNAS[archivo];
  const lineas = texto.split(/\r?\n/).filter((l) => l.trim() !== "");
  const [encabezado, ...datos] = lineas;
  if (!encabezado?.startsWith("Run Fondo;")) {
    throw new ErrorFuente(FUENTE_CMF_FONDOS.nombre, archivo, "archivo sin el encabezado esperado");
  }
  const filas: FilaCartera[] = [];
  let malas = 0;
  for (const linea of datos) {
    const c = linea.split(";");
    const validada =
      c.length === columnas.total
        ? EsquemaFila.safeParse({
            run: c[0],
            nombreFondo: c[1],
            nemotecnico: c[2],
            emisor: columnas.emisor === null ? null : c[columnas.emisor] || null,
            tipo: c[columnas.tipo],
            pais: c[columnas.pais],
            // La CMF escribe ".159" y "12.8": punto decimal, sin miles.
            porcentaje: Number(c[columnas.total - 1]),
            archivo,
          })
        : null;
    if (validada?.success) {
      const deuda = archivo === "NACI" ? deudaNacional(c) : null;
      const idEmisor = archivo === "NACI" ? c[3]?.trim() : undefined;
      filas.push({
        ...validada.data,
        ...(deuda ? { deuda } : {}),
        ...(idEmisor ? { idEmisor } : {}),
      });
    } else malas++;
  }
  if (malas > datos.length * MAX_FILAS_MALAS) {
    throw new ErrorFuente(
      FUENTE_CMF_FONDOS.nombre,
      archivo,
      `${malas} de ${datos.length} filas no se pudieron leer`,
    );
  }
  return filas;
}

/** Nombre completo y administradora de un fondo, según el listado de fondos vigentes de la CMF. */
export interface FichaFondo {
  nombreLargo: string;
  administradora: string;
}

const decodificarHtml = (texto: string) =>
  texto
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();

/** Lee el listado de fondos mutuos vigentes (RUN → nombre y administradora). Pura. */
export function leerListadoFondos(html: string): Map<string, FichaFondo> {
  const fichas = new Map<string, FichaFondo>();
  const filas = html.matchAll(
    /rut=(\d+)&[^"]*"[^>]*>\s*\d+-[\dkK]\s*<\/a>\s*<\/td>\s*<td>\s*<a[^>]*>([^<]+)<\/a>\s*<\/td>\s*<td>([^<]*)<\/td>/g,
  );
  for (const [, run, nombre, administradora] of filas) {
    const nombreLargo = decodificarHtml(nombre!);
    const admin = decodificarHtml(administradora!);
    if (nombreLargo && admin) fichas.set(run!, { nombreLargo, administradora: admin });
  }
  return fichas;
}

/** Mes de la cartera: `{ año: 2026, mes: 11 }` → "2026-11". */
export interface MesCartera {
  año: number;
  mes: number;
}

export const textoMes = ({ año, mes }: MesCartera) => `${año}-${String(mes).padStart(2, "0")}`;

export function mesAnterior({ año, mes }: MesCartera): MesCartera {
  return mes === 1 ? { año: año - 1, mes: 12 } : { año, mes: mes - 1 };
}

async function pedir(url: string, dato: string, init: RequestInit = {}): Promise<string> {
  let respuesta: Response;
  try {
    respuesta = await fetch(url, {
      ...init,
      headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)", ...init.headers },
      signal: AbortSignal.timeout(FUENTE_CMF_FONDOS.tiempoMaximoMs),
      cache: "no-store",
    });
  } catch (error) {
    throw new ErrorFuente(FUENTE_CMF_FONDOS.nombre, dato, `sin respuesta (${String(error)})`);
  }
  if (!respuesta.ok) {
    throw new ErrorFuente(FUENTE_CMF_FONDOS.nombre, dato, `HTTP ${respuesta.status}`);
  }
  // La CMF no declara la codificación; el archivo viene en UTF-8 (verificado el 2026-12-07).
  return new TextDecoder("utf-8").decode(await respuesta.arrayBuffer());
}

/** Si el mes aún no se publica, la CMF responde un texto corto: "Sin información". */
const SIN_PUBLICAR = /^\s*sin informaci/i;

/** Descarga un archivo de cartera; `null` si ese mes todavía no está publicado. */
export async function descargarCartera(
  mes: MesCartera,
  archivo: ArchivoCartera,
): Promise<FilaCartera[] | null> {
  const cuerpo = new URLSearchParams({
    mm: String(mes.mes),
    aa: String(mes.año),
    cartera: archivo,
  });
  const texto = await pedir(FUENTE_CMF_FONDOS.url, `cartera ${archivo} ${textoMes(mes)}`, {
    method: "POST",
    body: cuerpo,
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
  });
  return SIN_PUBLICAR.test(texto) ? null : leerCartera(texto, archivo);
}

export async function descargarListadoFondos(): Promise<Map<string, FichaFondo>> {
  return leerListadoFondos(await pedir(FUENTE_CMF_FONDOS.urlListado, "listado de fondos"));
}
