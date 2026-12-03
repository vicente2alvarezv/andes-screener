import { cacheLife } from "next/cache";
import { CONFIG_NOTICIAS, FUENTES_NOTICIAS_CHILE } from "@/config/noticias";
import {
  agruparNoticias,
  enVentana,
  seleccionarDestacadas,
  type GrupoNoticia,
  type Noticia,
  type NoticiaDestacada,
} from "@/lib/calculos/noticias";
import { obtenerFeed } from "@/lib/providers/rss";

interface NoticiasCrudas {
  noticias: Noticia[];
  /** Medios que no respondieron en esta consulta. */
  fuentesConError: string[];
  consultadoEn: string;
}

/** Todos los feeds, con caché de 5 minutos. Un medio caído no bota a los demás. */
async function obtenerNoticiasCacheadas(): Promise<NoticiasCrudas> {
  "use cache";
  cacheLife({ stale: 60, revalidate: CONFIG_NOTICIAS.revalidarCada, expire: 3600 });
  const resultados = await Promise.allSettled(FUENTES_NOTICIAS_CHILE.map(obtenerFeed));
  const fuentesConError: string[] = [];
  const noticias = resultados.flatMap((r, i) => {
    if (r.status === "fulfilled") return r.value;
    fuentesConError.push(FUENTES_NOTICIAS_CHILE[i]!.id);
    console.error("[noticias]", r.reason instanceof Error ? r.reason.message : r.reason);
    return [];
  });
  return { noticias, fuentesConError, consultadoEn: new Date().toISOString() };
}

export interface RespuestaNoticias {
  destacadas: NoticiaDestacada[];
  ultimas: GrupoNoticia[];
  fuentesConError: string[];
  consultadoEn: string | null;
}

/**
 * Noticias de Chile: las que más afectan a empresas del universo (por reglas, con su razón) y las
 * últimas publicadas. `sorpresaHoy` es el σ del día de cada ticker.
 */
export async function obtenerNoticiasChile(
  sorpresaHoy: ReadonlyMap<string, number | null>,
  ahora: number,
): Promise<RespuestaNoticias> {
  let crudas: NoticiasCrudas;
  try {
    crudas = await obtenerNoticiasCacheadas();
  } catch (error) {
    console.error("[noticias]", error instanceof Error ? error.message : error);
    return {
      destacadas: [],
      ultimas: [],
      fuentesConError: FUENTES_NOTICIAS_CHILE.map((f) => f.id),
      consultadoEn: null,
    };
  }
  const grupos = agruparNoticias(crudas.noticias);
  const destacadas = seleccionarDestacadas(grupos, sorpresaHoy, ahora);
  const usadas = new Set(destacadas.map((d) => d.principal.id));
  return {
    destacadas,
    ultimas: enVentana(grupos, ahora)
      .filter((g) => !usadas.has(g.principal.id))
      .slice(0, CONFIG_NOTICIAS.ultimas),
    fuentesConError: crudas.fuentesConError,
    consultadoEn: crudas.consultadoEn,
  };
}
