import { io } from "next/cache";
import { obtenerSeriesFondos } from "@/lib/datos/series-fondos";

/**
 * GET /api/fondos/series
 * Retornos semanales, valor cuota diario y acciones conocidas de todos los fondos mutuos, en una
 * sola respuesta (D50). Van todos para que Cumbre arme el portafolio de cada persona en su
 * navegador sin que el servidor sepa qué fondos tiene.
 */
/** La primera carga pide ~5 trimestres por fondo (~2 min); después basta uno por fondo. */
export const maxDuration = 300;

export async function GET() {
  await io();
  try {
    return Response.json(await obtenerSeriesFondos(), {
      headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" },
    });
  } catch (error) {
    console.error("[series-fondos]", error instanceof Error ? error.message : error);
    return Response.json({ error: "La fuente no respondió" }, { status: 502 });
  }
}
