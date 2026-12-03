import { DEFINICIONES } from "@/config/definiciones";
import { esMercadoId } from "@/config/mercados";
import { obtenerSerie } from "@/lib/datos/series";

/**
 * GET /api/historia?mercado=chile&accion=ENTEL
 * Cierres de los últimos 90 días de una acción del universo, para el gráfico de su ficha.
 */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const mercado = params.get("mercado");
  const empresa = esMercadoId(mercado)
    ? DEFINICIONES[mercado].universo.find((e) => e.ticker === params.get("accion"))
    : undefined;
  if (!empresa) return Response.json({ error: "Acción desconocida" }, { status: 404 });

  try {
    const { sesiones } = await obtenerSerie(empresa.simboloYahoo, "2y");
    const desde = new Date(Date.now() - 90 * 86_400_000).toISOString().slice(0, 10);
    const puntos = sesiones
      .filter((s) => s.fecha >= desde)
      .map((s) => ({ fecha: s.fecha, valor: s.cierre }));
    return Response.json(
      { puntos },
      // La guarda la red de Vercel: muchas visitas a la misma acción son una sola consulta.
      { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=86400" } },
    );
  } catch (error) {
    console.error("[historia]", error instanceof Error ? error.message : error);
    return Response.json({ error: "La fuente no respondió" }, { status: 502 });
  }
}
