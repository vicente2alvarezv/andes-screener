import { cacheLife } from "next/cache";
import { UNIVERSO_CHILE } from "@/config/universo-chile";
import { UNIVERSO_USA } from "@/config/universo-usa";
import { MIN_ACCIONES_MAPA } from "@/config/fondos";
import {
  carterasDeAcciones,
  inversionesDeFondo,
  porPais,
  resumirFondos,
  ultimaCarteraPorFondo,
  type InversionFondo,
  type PesoAccion,
  type ResumenFondo,
  type Universos,
} from "@/lib/calculos/fondos";
import { cierreDeMes, perfilDeuda, type PerfilDeuda } from "@/lib/calculos/deuda";
import {
  descargarCartera,
  descargarListadoFondos,
  FUENTE_CMF_FONDOS,
  mesAnterior,
  textoMes,
  type FichaFondo,
  type FilaCartera,
  type MesCartera,
} from "@/lib/providers/cmf-fondos";
import { ErrorFuente } from "@/lib/providers/tipos";
import { fechaEnZona } from "@/lib/providers/reparacion";

export const FUENTE_FONDOS = {
  nombre: "CMF",
  url: FUENTE_CMF_FONDOS.urlPublica,
} as const;

/** Meses hacia atrás que se prueban: la CMF publica el mes anterior en los primeros días. */
const MESES_A_PROBAR = 4;
/**
 * Meses publicados que se juntan: cada administradora informa en distintos días, así que un fondo
 * que aún no informa el último mes se muestra con el anterior (D47).
 */
const MESES_A_JUNTAR = 3;
/** La instancia guarda los archivos leídos: abrir varios fondos no vuelve a bajarlos cada vez. */
const MEMORIA_MS = 6 * 3600_000;

interface CarteraMensual {
  /** El mes más reciente publicado. */
  periodo: string;
  filas: FilaCartera[];
  /** Mes de la cartera de cada fondo (puede ser anterior a `periodo`). */
  periodoDe: Map<string, string>;
  fichas: Map<string, FichaFondo>;
}

let memoria: { hasta: number; valor: Promise<CarteraMensual> } | null = null;

const UNIVERSOS: Universos = {
  chile: new Map(UNIVERSO_CHILE.map((e) => [e.ticker, e.nombreCorto])),
  internacional: new Map(UNIVERSO_USA.map((e) => [e.ticker, e.nombreCorto])),
};

/** Los dos archivos de un mes (nacional y extranjero); `null` si el mes aún no se publica. */
async function descargarMes(mes: MesCartera): Promise<FilaCartera[] | null> {
  const [nacional, extranjera] = await Promise.all([
    descargarCartera(mes, "NACI"),
    descargarCartera(mes, "EXTR"),
  ]);
  return nacional && extranjera ? [...nacional, ...extranjera] : null;
}

/** Los últimos meses publicados, y de cada fondo la cartera de su mes más reciente. */
async function descargarUltimaCartera(): Promise<CarteraMensual> {
  const [año, mes] = fechaEnZona(Date.now() / 1000, "America/Santiago")
    .split("-")
    .map(Number);
  const candidatos: MesCartera[] = [];
  let candidato: MesCartera = { año: año!, mes: mes! };
  for (let i = 0; i < MESES_A_PROBAR; i++) {
    candidato = mesAnterior(candidato);
    candidatos.push(candidato);
  }
  // El listado agrega nombre largo y administradora, y dice qué fondos siguen vigentes: si falla,
  // la cartera sigue sirviendo.
  const fichas = descargarListadoFondos().catch((error: unknown) => {
    console.error("[fondos] listado", error instanceof Error ? error.message : error);
    return new Map<string, FichaFondo>();
  });
  const descargados = await Promise.all(candidatos.map(descargarMes));
  const meses = candidatos
    .map((m, i) => ({ periodo: textoMes(m), filas: descargados[i] }))
    .filter((m): m is { periodo: string; filas: FilaCartera[] } => m.filas !== null)
    .slice(0, MESES_A_JUNTAR);
  if (meses.length === 0) {
    throw new ErrorFuente(FUENTE_CMF_FONDOS.nombre, "cartera", "sin meses publicados");
  }
  const listado = await fichas;
  const { filas, periodoDe } = ultimaCarteraPorFondo(
    meses,
    listado.size > 0 ? new Set(listado.keys()) : undefined,
  );
  return { periodo: meses[0]!.periodo, filas, periodoDe, fichas: listado };
}

function ultimaCartera(): Promise<CarteraMensual> {
  if (memoria && memoria.hasta > Date.now()) return memoria.valor;
  const valor = descargarUltimaCartera();
  memoria = { hasta: Date.now() + MEMORIA_MS, valor };
  // Un error no se guarda: la próxima visita vuelve a intentar.
  valor.catch(() => (memoria = null));
  return valor;
}

export interface ListaFondos {
  periodo: string;
  fuente: typeof FUENTE_FONDOS;
  fondos: ResumenFondo[];
}

export interface DetalleFondo extends ResumenFondo {
  periodo: string;
  fuente: typeof FUENTE_FONDOS;
  inversiones: InversionFondo[];
  porPais: { pais: string; porcentaje: number }[];
  /** Cómo es su deuda; `null` si casi no tiene bonos ni depósitos. */
  deuda: PerfilDeuda | null;
}

/** La cartera cambia una vez al mes: basta con revisarla una vez al día. */
const vidaFondos = () => cacheLife({ stale: 3600, revalidate: 24 * 3600, expire: 7 * 24 * 3600 });

/** Resumen de cada fondo con el mes de su cartera. */
const resumirConMes = (
  filas: FilaCartera[],
  fichas: Map<string, FichaFondo>,
  periodoDe: Map<string, string>,
) => resumirFondos(filas, fichas).map((f) => ({ ...f, periodo: periodoDe.get(f.run)! }));

export async function obtenerListaFondos(): Promise<ListaFondos> {
  "use cache: remote";
  vidaFondos();
  const { periodo, filas, fichas, periodoDe } = await ultimaCartera();
  return { periodo, fuente: FUENTE_FONDOS, fondos: resumirConMes(filas, fichas, periodoDe) };
}

export interface GaleriaFondos extends ListaFondos {
  /** Acciones chilenas de los fondos que traen mapa en miniatura. */
  carteras: Record<string, PesoAccion[]>;
  /** Fondos vigentes que todavía no tienen ninguna cartera informada en los últimos meses. */
  sinCartera: ({ run: string } & FichaFondo)[];
}

/** Todos los fondos y, para los que tienen acciones chilenas, su cartera de acciones. */
export async function obtenerGaleriaFondos(): Promise<GaleriaFondos> {
  "use cache: remote";
  vidaFondos();
  const { periodo, filas, fichas, periodoDe } = await ultimaCartera();
  const fondos = resumirConMes(filas, fichas, periodoDe);
  const conMapa = new Set(fondos.filter((f) => f.acciones >= MIN_ACCIONES_MAPA).map((f) => f.run));
  const sinCartera = [...fichas]
    .filter(([run]) => !periodoDe.has(run))
    .map(([run, ficha]) => ({ run, ...ficha }));
  return {
    periodo,
    fuente: FUENTE_FONDOS,
    fondos,
    carteras: carterasDeAcciones(filas, conMapa),
    sinCartera,
  };
}

/**
 * De cada fondo, solo sus inversiones en acciones que Andes cotiza (`chile:SQM-B`,
 * `internacional:AAPL`) con su % del activo. Es lo que Cumbre necesita para mirar a través del
 * fondo (D50).
 */
export async function obtenerCarterasConClave(): Promise<
  Record<string, { clave: string; porcentaje: number }[]>
> {
  "use cache: remote";
  vidaFondos();
  const { filas } = await ultimaCartera();
  const porFondo = new Map<string, FilaCartera[]>();
  for (const f of filas) {
    const delFondo = porFondo.get(f.run);
    if (delFondo) delFondo.push(f);
    else porFondo.set(f.run, [f]);
  }
  const carteras: Record<string, { clave: string; porcentaje: number }[]> = {};
  for (const [run, delFondo] of porFondo) {
    carteras[run] = inversionesDeFondo(delFondo, run, UNIVERSOS).flatMap((i) =>
      i.clave && i.porcentaje > 0 ? [{ clave: i.clave, porcentaje: i.porcentaje }] : [],
    );
  }
  return carteras;
}

/** `null` si no hay un fondo con ese RUN en la cartera del mes. */
export async function obtenerDetalleFondo(run: string): Promise<DetalleFondo | null> {
  "use cache: remote";
  vidaFondos();
  const { filas, fichas, periodoDe } = await ultimaCartera();
  const delFondo = filas.filter((f) => f.run === run);
  const [resumen] = resumirFondos(delFondo, fichas);
  if (!resumen) return null;
  const inversiones = inversionesDeFondo(delFondo, run, UNIVERSOS);
  const periodo = periodoDe.get(run)!;
  return {
    periodo,
    fuente: FUENTE_FONDOS,
    ...resumen,
    inversiones,
    porPais: porPais(inversiones),
    deuda: perfilDeuda(inversiones, cierreDeMes(periodo)),
  };
}
