import {
  ALIAS_EMPRESAS,
  CONFIG_NOTICIAS,
  NOTICIAS,
  TEMAS_RELEVANTES,
  type ReglasNoticias,
} from "@/config/noticias";

/** Una nota tal como llegó de un feed. `resumen` sirve para etiquetar; no se muestra. */
export interface Noticia {
  id: string;
  titulo: string;
  enlace: string;
  fuente: string;
  /** ISO. */
  publicadaEn: string;
  resumen: string;
}

/** La misma noticia contada por uno o más medios. */
export interface GrupoNoticia {
  /** La versión más reciente; su titular es el que se muestra. */
  principal: Noticia;
  noticias: Noticia[];
  /** Medios distintos que la publicaron. */
  fuentes: string[];
  /** Empresas del universo mencionadas (tickers). */
  tickers: string[];
  temas: string[];
  /** La primera vez que apareció (ISO). */
  primeraPublicacion: string;
}

export interface NoticiaDestacada extends GrupoNoticia {
  puntaje: number;
  /** Tickers mencionados que además se mueven de forma inusual hoy (|σ| ≥ 1). */
  moviendose: { ticker: string; sorpresa: number }[];
  nueva: boolean;
}

/** Minúsculas y sin tildes, para comparar palabras. */
export function normalizar(texto: string): string {
  return texto.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

/** Tickers del universo que una nota menciona, según `ALIAS_EMPRESAS` (conservador). */
export function etiquetarEmpresas(
  texto: string,
  alias: typeof ALIAS_EMPRESAS = ALIAS_EMPRESAS,
): string[] {
  return Object.entries(alias)
    .filter(([, reglas]) =>
      reglas.some((r) => r.patron.test(texto) && (!r.requiere || r.requiere.test(texto))),
    )
    .map(([ticker]) => ticker);
}

/** Temas que suelen mover una acción (resultados, dividendos, fusiones…). */
export function detectarTemas(
  texto: string,
  temas: typeof TEMAS_RELEVANTES = TEMAS_RELEVANTES,
): string[] {
  const normalizado = normalizar(texto);
  return temas.filter((t) => t.patron.test(normalizado)).map((t) => t.nombre);
}

const PALABRAS_VACIAS = new Set(
  (
    "para tras sobre entre como ante este esta estos estas desde hasta pero porque cuando donde " +
    "durante segun luego ademas tiene tienen sera seran puede pueden hace hacia mientras otros " +
    "otras millones chile chilena chileno anos cual cuales todo todos dice afirma " +
    "that this with from have will what says after over into their about here heres more than"
  ).split(" "),
);

/** Palabras con contenido de un titular (más de 3 letras, sin palabras vacías). */
export function palabrasClave(titulo: string): Set<string> {
  return new Set(
    normalizar(titulo)
      .split(/[^a-z0-9$]+/)
      .filter((p) => p.length > 3 && !PALABRAS_VACIAS.has(p)),
  );
}

/** Dos titulares cuentan la misma noticia si comparten buena parte de sus palabras clave. */
export function sonLaMismaNoticia(a: string, b: string): boolean {
  const pa = palabrasClave(a);
  const pb = palabrasClave(b);
  let comunes = 0;
  for (const p of pa) if (pb.has(p)) comunes++;
  const union = pa.size + pb.size - comunes;
  return (
    union > 0 &&
    comunes >= CONFIG_NOTICIAS.palabrasComunesMinimas &&
    comunes / union >= CONFIG_NOTICIAS.similitudMinima
  );
}

/**
 * Agrupa notas repetidas (el mismo link o el mismo hecho en otro medio) y etiqueta cada grupo.
 * Devuelve los grupos del más reciente al más antiguo.
 */
export function agruparNoticias(
  noticias: readonly Noticia[],
  reglas: ReglasNoticias = NOTICIAS.chile.reglas,
): GrupoNoticia[] {
  const porId = new Map<string, Noticia>();
  for (const n of noticias) if (!porId.has(n.id)) porId.set(n.id, n);
  const ordenadas = [...porId.values()].sort((a, b) => b.publicadaEn.localeCompare(a.publicadaEn));

  const grupos: Noticia[][] = [];
  for (const n of ordenadas) {
    const grupo = grupos.find((g) => g.some((m) => sonLaMismaNoticia(m.titulo, n.titulo)));
    if (grupo) grupo.push(n);
    else grupos.push([n]);
  }

  return grupos.map((g) => {
    const titulos = g.map((n) => n.titulo).join("\n");
    const texto = reglas.soloTitular
      ? titulos
      : g.map((n) => `${n.titulo}\n${n.resumen}`).join("\n");
    return {
      principal: g[0]!,
      noticias: g,
      fuentes: [...new Set(g.map((n) => n.fuente))],
      tickers: etiquetarEmpresas(texto, reglas.alias),
      temas: detectarTemas(titulos, reglas.temas),
      primeraPublicacion: g.at(-1)!.publicadaEn,
    };
  });
}

/**
 * Puntaje de relevancia para las empresas: menciones, temas que mueven acciones, cuántos medios la
 * cubren y si la acción mencionada se mueve de forma inusual hoy, todo descontado por antigüedad.
 */
export function puntuarGrupo(
  grupo: GrupoNoticia,
  sorpresaHoy: ReadonlyMap<string, number | null>,
  ahora: number,
): { puntaje: number; moviendose: { ticker: string; sorpresa: number }[] } {
  const p = CONFIG_NOTICIAS.puntos;
  const moviendose = grupo.tickers
    .map((ticker) => ({ ticker, sorpresa: sorpresaHoy.get(ticker) ?? null }))
    .filter((m): m is { ticker: string; sorpresa: number } => m.sorpresa !== null)
    .filter((m) => Math.abs(m.sorpresa) >= 1);
  const maxSorpresa = Math.max(0, ...moviendose.map((m) => Math.abs(m.sorpresa)));

  const bruto =
    Math.min(grupo.tickers.length, 2) * p.porEmpresa +
    Math.min(grupo.temas.length, p.maximoTemas) * p.porTema +
    (grupo.fuentes.length - 1) * p.porMedioAdicional +
    (maxSorpresa >= 2 ? p.sorpresaAlta : maxSorpresa >= 1 ? p.sorpresaMedia : 0);

  const horas = Math.max(0, (ahora - Date.parse(grupo.principal.publicadaEn)) / 3_600_000);
  return { puntaje: bruto / (1 + horas / CONFIG_NOTICIAS.vidaMediaHoras), moviendose };
}

/** Grupos dentro de la ventana de tiempo (y no del futuro), del más reciente al más antiguo. */
export function enVentana(grupos: readonly GrupoNoticia[], ahora: number): GrupoNoticia[] {
  const desde = ahora - CONFIG_NOTICIAS.ventanaHoras * 3_600_000;
  return grupos.filter((g) => {
    const t = Date.parse(g.principal.publicadaEn);
    return t >= desde && t <= ahora + 10 * 60_000;
  });
}

/** Las noticias que más afectan a empresas del universo. Solo entran las que mencionan alguna. */
export function seleccionarDestacadas(
  grupos: readonly GrupoNoticia[],
  sorpresaHoy: ReadonlyMap<string, number | null>,
  ahora: number,
  cantidad: number = CONFIG_NOTICIAS.destacadas,
): NoticiaDestacada[] {
  const candidatas = enVentana(grupos, ahora)
    .filter(
      (g) => g.tickers.length > 0 && g.tickers.length <= CONFIG_NOTICIAS.maximoEmpresasPorNoticia,
    )
    .map((g) => {
      const { puntaje, moviendose } = puntuarGrupo(g, sorpresaHoy, ahora);
      const edadMin = (ahora - Date.parse(g.primeraPublicacion)) / 60_000;
      return { ...g, puntaje, moviendose, nueva: edadMin <= CONFIG_NOTICIAS.minutosNueva };
    })
    .sort((a, b) => b.puntaje - a.puntaje);

  // Variedad: una segunda nota sobre las mismas empresas no desplaza a otra empresa del top.
  const elegidas: NoticiaDestacada[] = [];
  for (const c of candidatas) {
    if (elegidas.length >= cantidad) break;
    const repetida = elegidas.some((e) => c.tickers.every((t) => e.tickers.includes(t)));
    if (!repetida) elegidas.push(c);
  }
  return elegidas;
}
