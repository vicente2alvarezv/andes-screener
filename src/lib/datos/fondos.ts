import { cacheLife } from "next/cache";
import { UNIVERSO_CHILE } from "@/config/universo-chile";
import { UNIVERSO_USA } from "@/config/universo-usa";
import { MIN_ACCIONES_MAPA } from "@/config/fondos";
import {
  carterasDeAcciones,
  inversionesDeFondo,
  porPais,
  resumirFondos,
  type InversionFondo,
  type PesoAccion,
  type ResumenFondo,
  type Universos,
} from "@/lib/calculos/fondos";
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
const MESES_A_PROBAR = 3;
/** La instancia guarda el archivo leído: abrir varios fondos no vuelve a bajar 3 MB cada vez. */
const MEMORIA_MS = 6 * 3600_000;

interface CarteraMensual {
  periodo: string;
  filas: FilaCartera[];
  fichas: Map<string, FichaFondo>;
}

let memoria: { hasta: number; valor: Promise<CarteraMensual> } | null = null;

const UNIVERSOS: Universos = {
  chile: new Map(UNIVERSO_CHILE.map((e) => [e.ticker, e.nombreCorto])),
  internacional: new Map(UNIVERSO_USA.map((e) => [e.ticker, e.nombreCorto])),
};

/** El último mes con los dos archivos publicados (nacional y extranjero). */
async function descargarUltimaCartera(): Promise<CarteraMensual> {
  const [año, mes] = fechaEnZona(Date.now() / 1000, "America/Santiago")
    .split("-")
    .map(Number);
  let candidato: MesCartera = mesAnterior({ año: año!, mes: mes! });
  // El listado solo agrega nombre largo y administradora: si falla, la cartera sigue sirviendo.
  const fichas = descargarListadoFondos().catch((error: unknown) => {
    console.error("[fondos] listado", error instanceof Error ? error.message : error);
    return new Map<string, FichaFondo>();
  });
  for (let i = 0; i < MESES_A_PROBAR; i++) {
    const [nacional, extranjera] = await Promise.all([
      descargarCartera(candidato, "NACI"),
      descargarCartera(candidato, "EXTR"),
    ]);
    if (nacional && extranjera) {
      return {
        periodo: textoMes(candidato),
        filas: [...nacional, ...extranjera],
        fichas: await fichas,
      };
    }
    candidato = mesAnterior(candidato);
  }
  throw new ErrorFuente(FUENTE_CMF_FONDOS.nombre, "cartera", "sin meses publicados");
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
}

/** La cartera cambia una vez al mes: basta con revisarla una vez al día. */
const vidaFondos = () => cacheLife({ stale: 3600, revalidate: 24 * 3600, expire: 7 * 24 * 3600 });

export async function obtenerListaFondos(): Promise<ListaFondos> {
  "use cache: remote";
  vidaFondos();
  const { periodo, filas, fichas } = await ultimaCartera();
  return { periodo, fuente: FUENTE_FONDOS, fondos: resumirFondos(filas, fichas) };
}

export interface GaleriaFondos extends ListaFondos {
  /** Acciones chilenas de los fondos que traen mapa en miniatura. */
  carteras: Record<string, PesoAccion[]>;
}

/** Todos los fondos y, para los que tienen acciones chilenas, su cartera de acciones. */
export async function obtenerGaleriaFondos(): Promise<GaleriaFondos> {
  "use cache: remote";
  vidaFondos();
  const { periodo, filas, fichas } = await ultimaCartera();
  const fondos = resumirFondos(filas, fichas);
  const conMapa = new Set(fondos.filter((f) => f.acciones >= MIN_ACCIONES_MAPA).map((f) => f.run));
  return { periodo, fuente: FUENTE_FONDOS, fondos, carteras: carterasDeAcciones(filas, conMapa) };
}

/** `null` si no hay un fondo con ese RUN en la cartera del mes. */
export async function obtenerDetalleFondo(run: string): Promise<DetalleFondo | null> {
  "use cache: remote";
  vidaFondos();
  const { periodo, filas, fichas } = await ultimaCartera();
  const delFondo = filas.filter((f) => f.run === run);
  const [resumen] = resumirFondos(delFondo, fichas);
  if (!resumen) return null;
  const inversiones = inversionesDeFondo(delFondo, run, UNIVERSOS);
  return {
    periodo,
    fuente: FUENTE_FONDOS,
    ...resumen,
    inversiones,
    porPais: porPais(inversiones),
  };
}
