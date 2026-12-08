import type { ClaveInversion } from "@/lib/inversiones";
import { claveInversion } from "@/lib/inversiones";
import {
  grupoDeTipo,
  TIPOS_INSTRUMENTO,
  type DatosDeuda,
  type FichaFondo,
  type FilaCartera,
  type GrupoInstrumento,
} from "@/lib/providers/cmf-fondos";

export type TotalPorTipo = Record<GrupoInstrumento, number>;

/** Un fondo en la lista: cuánto tiene en cada tipo de instrumento. Contrato público (D44). */
export interface ResumenFondo {
  run: string;
  /** Nombre corto que usa la CMF en la cartera (20 caracteres). */
  nombre: string;
  /** Nombre completo y administradora, del listado de fondos vigentes (si respondió). */
  nombreLargo?: string;
  administradora?: string;
  /** % del activo en cada grupo, sumando inversiones nacionales y extranjeras. */
  totalPorTipo: TotalPorTipo;
  /** % del activo en acciones chilenas: las que se pueden pintar en el mapa de Andes. */
  acciones: number;
  /** % del activo en inversiones extranjeras (archivo EXTR). */
  extranjero: number;
  /** Mes de su cartera ("2026-10"): puede ser anterior al último si la administradora aún no informa (D47). */
  periodo?: string;
}

export interface InversionFondo {
  nemotecnico: string;
  /** Emisor (extranjeras) o nombre de la empresa si Andes la cotiza. */
  nombre?: string;
  /** Código de la CMF (ACC, BB, CFME…). */
  tipo: string;
  grupo: GrupoInstrumento;
  pais: string;
  porcentaje: number;
  /** `chile:TICKER` o `internacional:TICKER` si es una acción que Andes ya cotiza. */
  clave: ClaveInversion | null;
  /** Emisor, vencimiento, moneda y clasificación, si es deuda nacional. */
  deuda?: DatosDeuda;
  /** RUT del emisor o RUN del fondo, si es del archivo nacional. */
  idEmisor?: string;
}

/** Empresas que Andes cotiza, para reconocerlas dentro de una cartera. */
export interface Universos {
  chile: ReadonlyMap<string, string>;
  internacional: ReadonlyMap<string, string>;
}

const redondear = (v: number, decimales = 2) => Number(v.toFixed(decimales));

/**
 * ¿Es una acción que Andes ya cotiza? Las chilenas usan el mismo nemotécnico que la bolsa (SQM-B).
 * Las extranjeras vienen al estilo Bloomberg ("BAP US EQUITY"): solo se reconocen las de EE.UU.
 */
export function claveDeFila(fila: FilaCartera, universos: Universos): ClaveInversion | null {
  if (grupoDeTipo(fila.tipo) !== "acciones") return null;
  if (fila.archivo === "NACI") {
    return universos.chile.has(fila.nemotecnico) ? claveInversion("chile", fila.nemotecnico) : null;
  }
  const [ticker, bolsa] = fila.nemotecnico.toUpperCase().split(/\s+/);
  return bolsa === "US" && ticker && universos.internacional.has(ticker)
    ? claveInversion("internacional", ticker)
    : null;
}

const totalVacio = (): TotalPorTipo =>
  Object.fromEntries(TIPOS_INSTRUMENTO.map((t) => [t, 0])) as TotalPorTipo;

export interface MesDeCartera {
  /** "2026-11". */
  periodo: string;
  filas: readonly FilaCartera[];
}

/**
 * La cartera más reciente de cada fondo. Las administradoras informan a la CMF en distintos días
 * del mes: el 7 dic 2026 BICE aún no informaba noviembre y diez fondos suyos (Security Gold entre
 * ellos) habían desaparecido de la lista. Cada fondo usa el último mes en que aparece; si hay
 * listado de fondos vigentes, los que solo vienen en meses anteriores deben estar vigentes.
 */
export function ultimaCarteraPorFondo(
  meses: readonly MesDeCartera[],
  vigentes?: ReadonlySet<string>,
): { filas: FilaCartera[]; periodoDe: Map<string, string> } {
  const ordenados = [...meses].sort((a, b) => b.periodo.localeCompare(a.periodo));
  const periodoDe = new Map<string, string>();
  const filas: FilaCartera[] = [];
  ordenados.forEach((mes, i) => {
    const nuevos = new Set<string>();
    for (const fila of mes.filas) {
      if (periodoDe.has(fila.run) && !nuevos.has(fila.run)) continue;
      if (i > 0 && vigentes && !vigentes.has(fila.run)) continue;
      if (!nuevos.has(fila.run)) {
        nuevos.add(fila.run);
        periodoDe.set(fila.run, mes.periodo);
      }
      filas.push(fila);
    }
  });
  return { filas, periodoDe };
}

/**
 * Agrupa por RUN, no por nombre: hay nombres repetidos entre administradoras ("CHILE EQUITIES"
 * sumaba 198 % al juntarlos por nombre).
 */
export function resumirFondos(
  filas: readonly FilaCartera[],
  fichas: ReadonlyMap<string, FichaFondo> = new Map(),
): ResumenFondo[] {
  const porRun = new Map<string, ResumenFondo>();
  for (const fila of filas) {
    let fondo = porRun.get(fila.run);
    if (!fondo) {
      const ficha = fichas.get(fila.run);
      fondo = {
        run: fila.run,
        nombre: fila.nombreFondo,
        ...(ficha ? { nombreLargo: ficha.nombreLargo, administradora: ficha.administradora } : {}),
        totalPorTipo: totalVacio(),
        acciones: 0,
        extranjero: 0,
      };
      porRun.set(fila.run, fondo);
    }
    const grupo = grupoDeTipo(fila.tipo);
    fondo.totalPorTipo[grupo] += fila.porcentaje;
    if (fila.archivo === "EXTR") fondo.extranjero += fila.porcentaje;
    else if (grupo === "acciones") fondo.acciones += fila.porcentaje;
  }
  return [...porRun.values()]
    .map((f) => ({
      ...f,
      totalPorTipo: Object.fromEntries(
        TIPOS_INSTRUMENTO.map((t) => [t, redondear(f.totalPorTipo[t])]),
      ) as TotalPorTipo,
      acciones: redondear(f.acciones),
      extranjero: redondear(f.extranjero),
    }))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es") || a.run.localeCompare(b.run));
}

/**
 * Inversiones de un fondo, de mayor a menor. Una misma acción o bono puede venir en varias filas
 * (compras en distintas fechas o custodios): se suman.
 */
export function inversionesDeFondo(
  filas: readonly FilaCartera[],
  run: string,
  universos: Universos,
): InversionFondo[] {
  const porInstrumento = new Map<string, InversionFondo>();
  for (const fila of filas) {
    if (fila.run !== run) continue;
    const llave = `${fila.archivo}|${fila.nemotecnico}|${fila.tipo}`;
    const existente = porInstrumento.get(llave);
    if (existente) {
      existente.porcentaje += fila.porcentaje;
      continue;
    }
    const clave = claveDeFila(fila, universos);
    const [mercado, ticker] = clave ? (clave.split(":") as [keyof Universos, string]) : [];
    const nombre = mercado && ticker ? universos[mercado].get(ticker) : (fila.emisor ?? undefined);
    porInstrumento.set(llave, {
      nemotecnico: fila.nemotecnico,
      ...(nombre ? { nombre } : {}),
      tipo: fila.tipo,
      grupo: grupoDeTipo(fila.tipo),
      pais: fila.pais,
      porcentaje: fila.porcentaje,
      clave,
      ...(fila.deuda ? { deuda: fila.deuda } : {}),
      ...(fila.idEmisor ? { idEmisor: fila.idEmisor } : {}),
    });
  }
  return [...porInstrumento.values()]
    .map((i) => ({ ...i, porcentaje: redondear(i.porcentaje, 3) }))
    .sort((a, b) => b.porcentaje - a.porcentaje);
}

/** % del activo por país del emisor, de mayor a menor. */
export function porPais(
  inversiones: readonly InversionFondo[],
): { pais: string; porcentaje: number }[] {
  const suma = new Map<string, number>();
  for (const i of inversiones) suma.set(i.pais, (suma.get(i.pais) ?? 0) + i.porcentaje);
  return [...suma.entries()]
    .map(([pais, porcentaje]) => ({ pais, porcentaje: redondear(porcentaje) }))
    .sort((a, b) => b.porcentaje - a.porcentaje);
}

/** Una acción chilena dentro de un fondo: su nemotécnico y su % sobre el activo del fondo. */
export interface PesoAccion {
  ticker: string;
  porcentaje: number;
}

/**
 * Acciones chilenas de cada fondo pedido, sumando filas repetidas, de mayor a menor. Es lo que
 * dibujan los mapas en miniatura de la galería.
 */
export function carterasDeAcciones(
  filas: readonly FilaCartera[],
  runs: ReadonlySet<string>,
): Record<string, PesoAccion[]> {
  const suma = new Map<string, Map<string, number>>();
  for (const f of filas) {
    if (f.archivo !== "NACI" || grupoDeTipo(f.tipo) !== "acciones" || !runs.has(f.run)) continue;
    const delFondo = suma.get(f.run) ?? new Map<string, number>();
    delFondo.set(f.nemotecnico, (delFondo.get(f.nemotecnico) ?? 0) + f.porcentaje);
    suma.set(f.run, delFondo);
  }
  return Object.fromEntries(
    [...suma].map(([run, acciones]) => [
      run,
      [...acciones]
        .filter(([, p]) => p > 0)
        .map(([ticker, p]) => ({ ticker, porcentaje: redondear(p, 3) }))
        .sort((a, b) => b.porcentaje - a.porcentaje),
    ]),
  );
}

/** Grupos de la galería, armados por Andes con la cartera informada (no son categorías de la CMF). */
export const CATEGORIAS_FONDO = [
  { id: "acciones-chile", nombre: "Acciones chilenas" },
  { id: "mixto", nombre: "Mixtos" },
  { id: "deuda", nombre: "Bonos y depósitos" },
  { id: "extranjero", nombre: "Inversión extranjera" },
] as const;
export type CategoriaFondo = (typeof CATEGORIAS_FONDO)[number]["id"];

/** Desde qué % un grupo define al fondo. */
export const UMBRAL_CATEGORIA = { accionesChile: 60, extranjero: 50, deuda: 60 } as const;

export function categoriaFondo(
  f: Pick<ResumenFondo, "acciones" | "extranjero" | "totalPorTipo">,
): CategoriaFondo {
  if (f.acciones >= UMBRAL_CATEGORIA.accionesChile) return "acciones-chile";
  if (f.extranjero >= UMBRAL_CATEGORIA.extranjero) return "extranjero";
  if (f.totalPorTipo.bonos + f.totalPorTipo.depositos >= UMBRAL_CATEGORIA.deuda) return "deuda";
  return "mixto";
}

/**
 * Cuánto se movieron hoy las acciones chilenas del fondo, ponderadas por su peso en la cartera
 * informada. No es la rentabilidad del fondo: ignora bonos, caja, comisiones y lo que compró o
 * vendió desde el cierre de mes. `cubre` es la fracción del peso en acciones que tiene variación.
 */
export function movimientoPonderado(
  acciones: readonly PesoAccion[],
  variaciones: ReadonlyMap<string, number | null>,
): { variacion: number; cubre: number } | null {
  let conDato = 0;
  let suma = 0;
  let total = 0;
  for (const a of acciones) {
    total += a.porcentaje;
    const v = variaciones.get(a.ticker);
    if (v == null) continue;
    conDato += a.porcentaje;
    suma += v * a.porcentaje;
  }
  return conDato > 0 ? { variacion: suma / conDato, cubre: conDato / total } : null;
}

export interface DiferenciaIndice {
  ticker: string;
  /** Peso dentro de las acciones chilenas del fondo y del índice, como fracción. */
  fondo: number;
  indice: number;
}

const normalizar = (acciones: readonly PesoAccion[]) => {
  const total = acciones.reduce((s, a) => s + a.porcentaje, 0);
  return new Map(acciones.map((a) => [a.ticker, total > 0 ? a.porcentaje / total : 0]));
};

/**
 * Compara las acciones chilenas del fondo con las del índice, cada una sobre su propio total.
 * `coincidencia` es la parte común (suma de los mínimos): 1 = mismo reparto que el índice.
 */
export function compararConIndice(
  fondo: readonly PesoAccion[],
  indice: readonly PesoAccion[],
): { coincidencia: number; diferencias: DiferenciaIndice[] } {
  const f = normalizar(fondo);
  const i = normalizar(indice);
  const diferencias = [...new Set([...f.keys(), ...i.keys()])]
    .map((ticker) => ({ ticker, fondo: f.get(ticker) ?? 0, indice: i.get(ticker) ?? 0 }))
    .sort((a, b) => Math.abs(b.fondo - b.indice) - Math.abs(a.fondo - a.indice));
  const coincidencia = diferencias.reduce((s, d) => s + Math.min(d.fondo, d.indice), 0);
  return { coincidencia, diferencias };
}
