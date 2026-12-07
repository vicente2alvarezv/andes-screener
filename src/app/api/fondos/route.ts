import { io } from "next/cache";
import { z } from "zod";
import { obtenerDetalleFondo, obtenerListaFondos } from "@/lib/datos/fondos";

const EsquemaRun = z.string().regex(/^\d{3,6}$/);

/** La cartera es mensual: un día de caché en el CDN, y uno más sirviendo la anterior si la CMF cae. */
const CACHE = { "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=86400" };

/**
 * GET /api/fondos · GET /api/fondos?run=9019
 * Cartera de los fondos mutuos chilenos al cierre del último mes publicado por la CMF. Sin `run`,
 * la lista con la mezcla de cada fondo; con `run`, todas sus inversiones. Contrato público: lo usa
 * Cumbre (D44).
 */
export async function GET(request: Request) {
  await io();
  const run = new URL(request.url).searchParams.get("run");
  try {
    if (run === null) return Response.json(await obtenerListaFondos(), { headers: CACHE });
    const runValido = EsquemaRun.safeParse(run);
    const detalle = runValido.success ? await obtenerDetalleFondo(runValido.data) : null;
    if (!detalle) {
      return Response.json({ error: "No hay un fondo mutuo con ese RUN" }, { status: 404 });
    }
    return Response.json(detalle, { headers: CACHE });
  } catch (error) {
    console.error("[fondos]", error instanceof Error ? error.message : error);
    return Response.json(
      { error: "La CMF no respondió; la cartera de los fondos no está disponible por ahora" },
      { status: 502 },
    );
  }
}
