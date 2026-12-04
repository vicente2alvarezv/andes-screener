import { io } from "next/cache";
import { obtenerRetornosSemanales } from "@/lib/datos/retornos-semanales";

/**
 * GET /api/retornos
 * Retornos semanales de todas las acciones. Se envían todas para que el navegador calcule el riesgo de
 * la lista de cada persona sin que el servidor sepa cuáles eligió.
 */
export async function GET() {
  await io();
  try {
    return Response.json(await obtenerRetornosSemanales(), {
      headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" },
    });
  } catch (error) {
    console.error("[retornos]", error instanceof Error ? error.message : error);
    return Response.json({ error: "La fuente no respondió" }, { status: 502 });
  }
}
