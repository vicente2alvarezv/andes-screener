import { cacheLife } from "next/cache";
import type { MercadoId } from "@/config/mercados";
import { CONFIG_NOTICIAS, NOTICIAS } from "@/config/noticias";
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
  grupos: GrupoNoticia[];
  /** Medios que no respondieron en esta consulta. */
  fuentesConError: string[];
  consultadoEn: string;
}

/**
 * Todos los feeds, agrupados y etiquetados, en la caché compartida (5 minutos). Un medio caído no
 * bota a los demás. La bajada solo sirve para etiquetar, así que no se guarda.
 */
async function obtenerNoticiasCacheadas(mercado: MercadoId): Promise<NoticiasCrudas> {
  "use cache: remote";
  const { fuentes, reglas } = NOTICIAS[mercado];
  cacheLife({ stale: 60, revalidate: CONFIG_NOTICIAS.revalidarCada, expire: 24 * 3600 });
  const resultados = await Promise.allSettled(fuentes.map(obtenerFeed));
  const fuentesConError: string[] = [];
  const noticias = resultados.flatMap((r, i) => {
    if (r.status === "fulfilled") return r.value;
    fuentesConError.push(fuentes[i]!.id);
    console.error("[noticias]", r.reason instanceof Error ? r.reason.message : r.reason);
    return [];
  });
  if (fuentesConError.length === fuentes.length) {
    throw new Error("Ningún medio respondió");
  }
  const sinBajada = (n: Noticia): Noticia => ({ ...n, resumen: "" });
  const grupos = enVentana(agruparNoticias(noticias, reglas), Date.now()).map((g) => ({
    ...g,
    principal: sinBajada(g.principal),
    noticias: g.noticias.map(sinBajada),
  }));
  return { grupos, fuentesConError, consultadoEn: new Date().toISOString() };
}

export interface RespuestaNoticias {
  destacadas: NoticiaDestacada[];
  ultimas: GrupoNoticia[];
  fuentesConError: string[];
  consultadoEn: string | null;
}

/**
 * Noticias de un mercado: las que más afectan a empresas del universo (por reglas, con su razón) y las
 * últimas publicadas. `sorpresaHoy` es el σ del día de cada ticker.
 */
export async function obtenerNoticias(
  mercado: MercadoId,
  sorpresaHoy: ReadonlyMap<string, number | null>,
  ahora: number,
): Promise<RespuestaNoticias> {
  let crudas: NoticiasCrudas;
  try {
    crudas = await obtenerNoticiasCacheadas(mercado);
  } catch (error) {
    console.error("[noticias]", error instanceof Error ? error.message : error);
    return {
      destacadas: [],
      ultimas: [],
      fuentesConError: NOTICIAS[mercado].fuentes.map((f) => f.id),
      consultadoEn: null,
    };
  }
  const { grupos } = crudas;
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
