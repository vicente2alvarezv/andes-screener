import { z } from "zod";
import { ErrorFuente } from "./tipos";

/**
 * Datos de las AFP que publica la Superintendencia de Pensiones (SP). Públicos, gratuitos y sin
 * clave, pero el sitio responde 404 si la petición no trae un User-Agent de navegador (verificado
 * el 2026-12-07). Tres estadísticas (D46):
 * - Valor cuota y patrimonio de cada fondo, diario (CSV por tipo de fondo).
 * - Rentabilidad real (descontada la UF), mensual, calculada por la propia SP.
 * - Cartera agregada de cada fondo por AFP, mensual (Cuadro Nº 2, en una página HTML).
 */
export const FUENTE_SP = {
  nombre: "Superintendencia de Pensiones",
  web: "https://www.spensiones.cl",
  urlCuotas: "https://www.spensiones.cl/apps/valoresCuotaFondo/vcfAFPxls.php",
  urlRentabilidad: "https://www.spensiones.cl/apps/rentabilidad/getRentabilidad.php?tiprent=FP",
  urlIndiceCarteras: "https://www.spensiones.cl/apps/loadCarteras/loadCarAgr.php",
  /** Páginas públicas para citar la fuente. */
  publica: {
    cuotas: "https://www.spensiones.cl/apps/valoresCuotaFondo/vcfAFP.php",
    rentabilidad: "https://www.spensiones.cl/apps/rentabilidad/getRentabilidad.php?tiprent=FP",
    comisiones: "https://www.spensiones.cl/portal/institucional/594/w3-propertyvalue-9598.html",
  },
  tiempoMaximoMs: 20_000,
} as const;

export const AFPS = [
  { id: "capital", columna: "CAPITAL", nombre: "Capital" },
  { id: "cuprum", columna: "CUPRUM", nombre: "Cuprum" },
  { id: "habitat", columna: "HABITAT", nombre: "Habitat" },
  { id: "modelo", columna: "MODELO", nombre: "Modelo" },
  { id: "planvital", columna: "PLANVITAL", nombre: "PlanVital" },
  { id: "provida", columna: "PROVIDA", nombre: "ProVida" },
  { id: "uno", columna: "UNO", nombre: "Uno" },
] as const;

export type AfpId = (typeof AFPS)[number]["id"];
export const TIPOS_FONDO = ["A", "B", "C", "D", "E"] as const;
export type TipoFondo = (typeof TIPOS_FONDO)[number];

const afpPorColumna = new Map<string, AfpId>(AFPS.map((a) => [a.columna, a.id]));

export function esAfpId(valor: string): valor is AfpId {
  return AFPS.some((a) => a.id === valor);
}

/** "84.438,32" → 84438.32; "-" o vacío → null. */
export function leerNumeroChileno(texto: string): number | null {
  const limpio = texto.trim().replace(/%$/, "");
  if (limpio === "" || limpio === "-") return null;
  const numero = Number(limpio.replace(/\./g, "").replace(",", "."));
  return Number.isFinite(numero) ? numero : null;
}

const decodificarEntidades = (texto: string) =>
  texto
    .replace(/&nbsp;/g, " ")
    .replace(/&([aeiouAEIOU])acute;/g, (_, v: string) => v.normalize("NFD") + "́")
    .replace(/&ntilde;/g, "ñ")
    .normalize("NFC");

/** Texto visible de un trozo de HTML: sin etiquetas, sin comentarios y con los espacios juntos. */
export function textoPlano(html: string): string {
  return decodificarEntidades(html.replace(/<!--[\s\S]*?-->/g, "").replace(/<[^>]+>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
}

/** Filas de las tablas de una página: cada una como la lista de textos de sus celdas. */
function filasDeTablas(html: string): string[][] {
  return html
    .split(/<tr[^>]*>/i)
    .slice(1)
    .map((fila) =>
      [...fila.split(/<\/tr>/i)[0]!.matchAll(/<t[dh][^>]*>([\s\S]*?)(?=<t[dh][\s>]|$)/gi)].map(
        (c) => textoPlano(c[1]!),
      ),
    );
}

// ---------------------------------------------------------------------------------------------
// Valor cuota y patrimonio

export interface PuntoCuota {
  fecha: string;
  valorCuota: number;
  /** Patrimonio del fondo en pesos. */
  patrimonio: number;
}

const EsquemaPunto = z.object({
  fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  valorCuota: z.number().positive(),
  patrimonio: z.number().positive(),
});

/**
 * Lee el CSV de valores cuota de un tipo de fondo. Trae una fila por día con un par (valor cuota,
 * patrimonio) por AFP; los últimos días pueden venir vacíos para algunas AFP mientras la SP los
 * confirma, y esos días simplemente no se agregan a la serie de esa AFP.
 */
export function leerValoresCuota(texto: string): Map<AfpId, PuntoCuota[]> {
  const lineas = texto.split(/\r?\n/);
  const inicio = lineas.findIndex((l) => l.startsWith("Fecha;"));
  if (inicio < 0) throw new ErrorFuente(FUENTE_SP.nombre, "valores cuota", "CSV sin encabezado");
  const columnas = lineas[inicio]!.split(";");
  const posiciones: { afp: AfpId; columna: number }[] = [];
  columnas.forEach((nombre, i) => {
    const afp = afpPorColumna.get(nombre.trim());
    if (afp) posiciones.push({ afp, columna: i });
  });
  if (posiciones.length !== AFPS.length) {
    throw new ErrorFuente(FUENTE_SP.nombre, "valores cuota", `encabezado inesperado: ${columnas}`);
  }
  const series = new Map<AfpId, PuntoCuota[]>(AFPS.map((a) => [a.id, []]));
  for (const linea of lineas.slice(inicio + 2)) {
    const celdas = linea.split(";");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(celdas[0] ?? "")) continue;
    for (const { afp, columna } of posiciones) {
      const punto = EsquemaPunto.safeParse({
        fecha: celdas[0],
        valorCuota: leerNumeroChileno(celdas[columna] ?? ""),
        patrimonio: leerNumeroChileno(celdas[columna + 1] ?? ""),
      });
      if (punto.success) series.get(afp)!.push(punto.data);
    }
  }
  if ([...series.values()].every((s) => s.length === 0)) {
    throw new ErrorFuente(FUENTE_SP.nombre, "valores cuota", "CSV sin datos");
  }
  return series;
}

// ---------------------------------------------------------------------------------------------
// Rentabilidad real

export interface Rentabilidad {
  /** Rentabilidad real del mes informado, en %. */
  mes: number | null;
  /** Desde enero hasta el mes informado. */
  año: number | null;
  /** Últimos 12 meses. */
  doceMeses: number | null;
  /** Promedio anual desde el 27 sep 2002 (cuando partieron los multifondos). Modelo y Uno no lo tienen. */
  promedioDesde2002: number | null;
}

export type FilaRentabilidad = AfpId | "sistema";

export interface RentabilidadMensual {
  /** "2026-11". */
  periodo: string;
  /** Rótulos de los periodos tal como los publica la SP: "Nov 2026", "Ene 2026-Nov 2026"… */
  rotulos: { mes: string; año: string; doceMeses: string; promedio: string };
  porFondo: Record<TipoFondo, Record<FilaRentabilidad, Rentabilidad>>;
}

const MESES_LARGOS = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
];

/** "Noviembre de 2026" → "2026-11". */
function periodoDeTitulo(titulo: string): string | null {
  const m = /([a-záéíóú]+) de (\d{4})/i.exec(titulo);
  if (!m) return null;
  const mes = MESES_LARGOS.indexOf(m[1]!.toLowerCase());
  return mes < 0 ? null : `${m[2]}-${String(mes + 1).padStart(2, "0")}`;
}

/**
 * Lee la página de rentabilidad real de la SP: una tabla por tipo de fondo, con una fila por AFP y
 * una del sistema. Los fondos C y E traen una columna extra (promedio desde 1981 y 2000) que no se
 * usa: se comparan los cinco fondos con las mismas cuatro cifras.
 */
export function leerRentabilidad(html: string): RentabilidadMensual {
  const porFondo: Partial<Record<TipoFondo, Record<FilaRentabilidad, Rentabilidad>>> = {};
  let periodo: string | null = null;
  let rotulos: RentabilidadMensual["rotulos"] | null = null;
  let fondo: TipoFondo | null = null;
  for (const celdas of filasDeTablas(html)) {
    const titulo = /RENTABILIDAD REAL DEL FONDO TIPO ([A-E])\b/.exec(celdas[0] ?? "");
    if (titulo) {
      fondo = titulo[1] as TipoFondo;
      porFondo[fondo] = {} as Record<FilaRentabilidad, Rentabilidad>;
      periodo ??= periodoDeTitulo(celdas[0]!);
      continue;
    }
    if (!fondo) continue;
    if (!rotulos && celdas.length >= 4 && /^[A-Z][a-z]{2} \d{4}$/.test(celdas[0] ?? "")) {
      rotulos = {
        mes: celdas[0]!,
        año: celdas[1]!.replace(/^Acumulado\s*/, ""),
        doceMeses: celdas[2]!.replace(/^Últimos 12 meses\s*/, ""),
        promedio: celdas[3]!.replace(/^Promedio Anual\s*Período\s*/, ""),
      };
      continue;
    }
    const nombre = celdas[0]?.toUpperCase() ?? "";
    const fila: FilaRentabilidad | undefined =
      nombre === "SISTEMA" ? "sistema" : afpPorColumna.get(nombre);
    if (!fila) continue;
    const [mes, año, doceMeses, promedioDesde2002] = celdas.slice(1, 5).map(leerNumeroChileno);
    porFondo[fondo]![fila] = {
      mes: mes ?? null,
      año: año ?? null,
      doceMeses: doceMeses ?? null,
      promedioDesde2002: promedioDesde2002 ?? null,
    };
  }
  const completos = TIPOS_FONDO.every(
    (t) => porFondo[t] && [...AFPS.map((a) => a.id), "sistema"].every((f) => f in porFondo[t]!),
  );
  if (!periodo || !rotulos || !completos) {
    throw new ErrorFuente(FUENTE_SP.nombre, "rentabilidad", "la página no trae las 5 tablas");
  }
  return { periodo, rotulos, porFondo: porFondo as RentabilidadMensual["porFondo"] };
}

// ---------------------------------------------------------------------------------------------
// Cartera agregada por AFP

export interface CarteraFondo {
  /** Activos totales del fondo, en millones de dólares. */
  totalMMUS: number;
  /** Porcentajes del fondo (pueden no sumar 100 por derivados negativos y redondeo). */
  nacional: number;
  extranjero: number;
  rentaVariable: number;
  rentaFija: number;
  derivados: number;
  otros: number;
  nacionalVariable: number;
  nacionalFija: number;
  extranjeroVariable: number;
  extranjeroFija: number;
}

export type ColumnaCartera = AfpId | "total";

export interface CarteraAfp {
  /** Fecha de cierre de la cartera, "2026-10-30". */
  fecha: string;
  porAfp: Record<ColumnaCartera, CarteraFondo>;
}

/** Filas del cuadro que se leen; "RENTA VARIABLE" y "RENTA FIJA" se repiten en cada sección. */
const FILAS_CARTERA: Record<string, (s: "nacional" | "extranjera") => keyof CarteraFondo | null> = {
  "INVERSIÓN NACIONAL TOTAL": () => "nacional",
  "INVERSIÓN EXTRANJERA TOTAL": () => "extranjero",
  "RENTA VARIABLE": (s) => (s === "nacional" ? "nacionalVariable" : "extranjeroVariable"),
  "RENTA FIJA": (s) => (s === "nacional" ? "nacionalFija" : "extranjeroFija"),
  "SUBTOTAL RENTA VARIABLE": () => "rentaVariable",
  "SUBTOTAL RENTA FIJA": () => "rentaFija",
  "SUBTOTAL DERIVADOS": () => "derivados",
  "SUBTOTAL OTROS": () => "otros",
};

/** "RENTA FIJA (9)" → "RENTA FIJA"; "OTROS NACIONALES(2)" → "OTROS NACIONALES". */
const nombreFila = (texto: string) => texto.replace(/\s*\(\s*\d+\)\s*$/, "").trim();

/**
 * Lee el Cuadro Nº 2 de un tipo de fondo: por AFP, millones de dólares y % del fondo de cada clase
 * de activo. Las columnas vienen en pares (MMUS$, %Fondo) en el orden del encabezado.
 */
export function leerCarteraAgregada(html: string): { fondo: TipoFondo; cartera: CarteraAfp } {
  const texto = textoPlano(html);
  const fondo = /TIPO ([A-E]) POR AFP/.exec(texto)?.[1] as TipoFondo | undefined;
  const fecha = /Al (\d{2})-(\d{2})-(\d{4})/.exec(texto);
  if (!fondo || !fecha) {
    throw new ErrorFuente(FUENTE_SP.nombre, "cartera", "cuadro sin fondo o sin fecha");
  }
  const filas = filasDeTablas(html);
  const encabezado = filas.find((f) => f.includes("CAPITAL") && f.includes("TOTAL"));
  if (!encabezado) throw new ErrorFuente(FUENTE_SP.nombre, "cartera", "cuadro sin encabezado");
  const columnas: ColumnaCartera[] = encabezado
    .filter((c) => c !== "")
    .map((c) => (c === "TOTAL" ? "total" : afpPorColumna.get(c)))
    .filter((c): c is ColumnaCartera => c !== undefined);
  if (columnas.length !== AFPS.length + 1) {
    throw new ErrorFuente(FUENTE_SP.nombre, "cartera", `columnas inesperadas: ${encabezado}`);
  }

  const valores = new Map<ColumnaCartera, Partial<CarteraFondo>>(columnas.map((c) => [c, {}]));
  let seccion: "nacional" | "extranjera" = "nacional";
  for (const celdas of filas) {
    const nombre = nombreFila(celdas[0] ?? "");
    if (nombre === "INVERSIÓN EXTRANJERA TOTAL") seccion = "extranjera";
    const campo = nombre === "TOTAL ACTIVOS" ? "totalMMUS" : FILAS_CARTERA[nombre]?.(seccion);
    if (!campo) continue;
    columnas.forEach((columna, i) => {
      // Celda 1 + 2i = MMUS$, 2 + 2i = %Fondo. Un "-" es cero: la SP lo usa para "no invierte".
      const celda = celdas[campo === "totalMMUS" ? 1 + 2 * i : 2 + 2 * i] ?? "";
      const valor = celda.trim() === "-" ? 0 : leerNumeroChileno(celda);
      if (valor !== null) valores.get(columna)![campo] = valor;
    });
  }

  const EsquemaCartera = z.object({
    totalMMUS: z.number().positive(),
    nacional: z.number(),
    extranjero: z.number(),
    rentaVariable: z.number(),
    rentaFija: z.number(),
    derivados: z.number(),
    otros: z.number(),
    nacionalVariable: z.number(),
    nacionalFija: z.number(),
    extranjeroVariable: z.number(),
    extranjeroFija: z.number(),
  });
  const porAfp = {} as Record<ColumnaCartera, CarteraFondo>;
  for (const [columna, parcial] of valores) {
    const validada = EsquemaCartera.safeParse(parcial);
    if (!validada.success) {
      throw new ErrorFuente(FUENTE_SP.nombre, `cartera ${fondo}`, `faltan filas en ${columna}`);
    }
    porAfp[columna] = validada.data;
  }
  return { fondo, cartera: { fecha: `${fecha[3]}-${fecha[2]}-${fecha[1]}`, porAfp } };
}

/**
 * Enlaces HTML del Cuadro Nº 2 en el índice mensual de carteras. La SP los cifra (`param=`), así que
 * no se pueden armar: se leen del índice, que los lista en orden Fondo A, B, C, D, E y Total.
 */
export function leerIndiceCarteras(html: string): Record<TipoFondo, string> | null {
  const inicio = html.indexOf("Total de Fondos por AFP");
  if (inicio < 0) return null;
  const fin = html.indexOf("</ul>", inicio);
  const bloque = html.slice(inicio, fin < 0 ? undefined : fin);
  const enlaces: Partial<Record<TipoFondo, string>> = {};
  for (const m of bloque.matchAll(
    />Fondo ([A-E])<\/td>[\s\S]*?HREF='(\/apps\/carteras\/genera_xsl_v2\.0\.php\?param=[A-Za-z0-9+/=]+)'/g,
  )) {
    enlaces[m[1] as TipoFondo] = `${FUENTE_SP.web}${m[2]}`;
  }
  return TIPOS_FONDO.every((t) => enlaces[t]) ? (enlaces as Record<TipoFondo, string>) : null;
}

// ---------------------------------------------------------------------------------------------
// Descargas

async function pedir(url: string, dato: string, codificacion: "utf-8" | "latin1"): Promise<string> {
  let respuesta: Response;
  try {
    respuesta = await fetch(url, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36",
      },
      signal: AbortSignal.timeout(FUENTE_SP.tiempoMaximoMs),
      redirect: "manual",
      cache: "no-store",
    });
  } catch (error) {
    throw new ErrorFuente(FUENTE_SP.nombre, dato, `sin respuesta (${String(error)})`);
  }
  if (!respuesta.ok) throw new ErrorFuente(FUENTE_SP.nombre, dato, `HTTP ${respuesta.status}`);
  return new TextDecoder(codificacion).decode(await respuesta.arrayBuffer());
}

/** Valores cuota de un tipo de fondo desde el 1 de enero del año pasado hasta `hoy` ("AAAA-MM-DD"). */
export async function descargarValoresCuota(
  fondo: TipoFondo,
  hoy: string,
): Promise<Map<AfpId, PuntoCuota[]>> {
  const año = Number(hoy.slice(0, 4));
  const parametros = new URLSearchParams({
    aaaaini: String(año - 1),
    aaaafin: String(año),
    tf: fondo,
    // La SP exige la fecha de consulta; sin ella responde un archivo vacío.
    fecconf: hoy.replaceAll("-", ""),
  });
  // El CSV solo trae cifras y nombres en ASCII.
  return leerValoresCuota(
    await pedir(`${FUENTE_SP.urlCuotas}?${parametros}`, `valores cuota ${fondo}`, "latin1"),
  );
}

export async function descargarRentabilidad(): Promise<RentabilidadMensual> {
  // La página declara iso-8859-1 y usa entidades HTML para los acentos.
  return leerRentabilidad(await pedir(FUENTE_SP.urlRentabilidad, "rentabilidad", "latin1"));
}

/**
 * Enlaces del Cuadro Nº 2 de un mes ("202610"); `null` si ese mes aún no se publica (la SP
 * redirige a otra página).
 */
export async function descargarIndiceCarteras(
  periodo: string,
): Promise<Record<TipoFondo, string> | null> {
  const parametros = new URLSearchParams({
    menu: "sci",
    menuN1: "estfinfp",
    menuN2: "NOID",
    orden: "20",
    periodo,
    ext: ".php",
  });
  try {
    return leerIndiceCarteras(
      await pedir(`${FUENTE_SP.urlIndiceCarteras}?${parametros}`, `índice ${periodo}`, "latin1"),
    );
  } catch (error) {
    if (error instanceof ErrorFuente && /HTTP 30\d/.test(error.message)) return null;
    throw error;
  }
}

export async function descargarCarteraAgregada(url: string, fondo: TipoFondo): Promise<CarteraAfp> {
  const leida = leerCarteraAgregada(await pedir(url, `cartera ${fondo}`, "utf-8"));
  if (leida.fondo !== fondo) {
    throw new ErrorFuente(FUENTE_SP.nombre, `cartera ${fondo}`, `trajo el fondo ${leida.fondo}`);
  }
  return leida.cartera;
}
