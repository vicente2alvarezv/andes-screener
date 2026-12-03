import { XMLParser } from "fast-xml-parser";
import { z } from "zod";
import { CONFIG_NOTICIAS, type FuenteNoticias } from "@/config/noticias";
import type { Noticia } from "@/lib/calculos/noticias";
import { ErrorFuente } from "./tipos";

const texto = z.union([z.string(), z.number()]).transform(String);

const EsquemaItem = z.object({
  title: texto,
  link: z.url(),
  pubDate: z.string(),
  description: texto.optional(),
});

const EsquemaFeed = z.object({
  rss: z.object({
    channel: z.object({ item: z.union([z.array(z.unknown()), z.unknown()]).optional() }),
  }),
});

const parser = new XMLParser({
  ignoreAttributes: true,
  htmlEntities: true,
  trimValues: true,
  // Un titular como "2026" no debe volverse número.
  parseTagValue: false,
});

const ENTIDADES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
};

/** Entidades que algunos medios dejan escritas dentro de CDATA (`&amp;`, `&#8220;`…). */
function decodificarEntidades(texto: string): string {
  return texto.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (original, cuerpo: string) => {
    if (cuerpo[0] === "#") {
      const codigo =
        cuerpo[1] === "x" || cuerpo[1] === "X"
          ? parseInt(cuerpo.slice(2), 16)
          : parseInt(cuerpo.slice(1), 10);
      return Number.isFinite(codigo) && codigo > 0 && codigo < 0x110000
        ? String.fromCodePoint(codigo)
        : original;
    }
    return ENTIDADES[cuerpo.toLowerCase()] ?? original;
  });
}

/** Quita etiquetas HTML, decodifica entidades y une espacios repetidos. */
function textoPlano(html: string): string {
  return decodificarEntidades(html.replace(/<[^>]+>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
}

/** El mismo artículo puede venir con http/https o con parámetros de campaña. */
function idDeEnlace(enlace: string): string {
  const url = new URL(enlace);
  return `${url.hostname.replace(/^www\./, "")}${url.pathname.replace(/\/$/, "")}`;
}

/** Lee un RSS 2.0 y devuelve sus notas válidas. Pura: recibe el XML. */
export function leerFeed(xml: string, fuente: string): Noticia[] {
  const feed = EsquemaFeed.safeParse(parser.parse(xml));
  if (!feed.success) throw new ErrorFuente(fuente, "rss", "formato inesperado");
  const crudos = feed.data.rss.channel.item;
  const items = Array.isArray(crudos) ? crudos : crudos ? [crudos] : [];

  return items.flatMap((crudo) => {
    const item = EsquemaItem.safeParse(crudo);
    if (!item.success) return [];
    const fecha = Date.parse(item.data.pubDate);
    const titulo = textoPlano(item.data.title);
    if (!Number.isFinite(fecha) || !titulo) return [];
    return [
      {
        id: idDeEnlace(item.data.link),
        titulo,
        enlace: item.data.link.replace(/^http:\/\//, "https://"),
        fuente,
        publicadaEn: new Date(fecha).toISOString(),
        resumen: textoPlano(item.data.description ?? "").slice(0, 600),
      },
    ];
  });
}

export async function obtenerFeed(fuente: FuenteNoticias): Promise<Noticia[]> {
  let respuesta: Response;
  try {
    respuesta = await fetch(fuente.url, {
      headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" },
      signal: AbortSignal.timeout(CONFIG_NOTICIAS.tiempoMaximoMs),
    });
  } catch (error) {
    throw new ErrorFuente(fuente.nombre, "rss", `sin respuesta (${String(error)})`);
  }
  if (!respuesta.ok) throw new ErrorFuente(fuente.nombre, "rss", `HTTP ${respuesta.status}`);
  return leerFeed(await respuesta.text(), fuente.id);
}
