import { DEFINICIONES } from "@/config/definiciones";
import { esMercadoId } from "@/config/mercados";
import { obtenerSerie } from "@/lib/datos/series";
import { velasAjustadas } from "@/lib/calculos/velas";

const DIAS_POR_DEFECTO = 365;
const DIAS_MAXIMOS = 730;

/**
 * GET /api/velas?mercado=chile&accion=SQM-B&dias=365
 * Velas diarias (apertura, máximo, mínimo, cierre y volumen) ajustadas por dividendos, para gráficos
 * de barras o velas. Contrato público: lo usa Cumbre (D41, D42).
 */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const mercado = params.get("mercado");
  const empresa = esMercadoId(mercado)
    ? DEFINICIONES[mercado].universo.find((e) => e.ticker === params.get("accion"))
    : undefined;
  if (!esMercadoId(mercado) || !empresa) {
    return Response.json({ error: "Acción desconocida" }, { status: 404 });
  }
  const dias = Math.min(DIAS_MAXIMOS, Math.max(5, Number(params.get("dias")) || DIAS_POR_DEFECTO));

  try {
    const { sesiones } = await obtenerSerie(empresa.simboloYahoo, "2y");
    const desde = new Date(Date.now() - dias * 86_400_000).toISOString().slice(0, 10);
    return Response.json(
      {
        mercado,
        ticker: empresa.ticker,
        moneda: DEFINICIONES[mercado].moneda,
        velas: velasAjustadas(sesiones.filter((s) => s.fecha >= desde)),
      },
      { headers: { "Cache-Control": "public, s-maxage=600, stale-while-revalidate=86400" } },
    );
  } catch (error) {
    console.error("[velas]", error instanceof Error ? error.message : error);
    return Response.json({ error: "La fuente no respondió" }, { status: 502 });
  }
}
