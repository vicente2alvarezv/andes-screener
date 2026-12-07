import { DEFINICIONES } from "@/config/definiciones";
import { SIMBOLO_USD_CLP } from "@/config/fuentes";
import { esMercadoId } from "@/config/mercados";
import { velasAjustadas } from "@/lib/calculos/velas";
import { obtenerSerie } from "@/lib/datos/series";

const DIAS_POR_DEFECTO = 365;
const DIAS_MAXIMOS = 730;

/** Qué serie se pide: una acción del universo o el dólar en pesos. `null` si no existe. */
function serieDe(params: URLSearchParams) {
  if (params.get("serie") === "usdclp") {
    return { simbolo: SIMBOLO_USD_CLP, mercado: null, ticker: "USDCLP", moneda: "CLP" as const };
  }
  const mercado = params.get("mercado");
  if (!esMercadoId(mercado)) return null;
  const empresa = DEFINICIONES[mercado].universo.find((e) => e.ticker === params.get("accion"));
  return empresa
    ? {
        simbolo: empresa.simboloYahoo,
        mercado,
        ticker: empresa.ticker,
        moneda: DEFINICIONES[mercado].moneda,
      }
    : null;
}

/**
 * GET /api/velas?mercado=chile&accion=SQM-B&dias=365 · GET /api/velas?serie=usdclp&dias=365
 * Velas diarias (apertura, máximo, mínimo, cierre y volumen) ajustadas por dividendos, para gráficos
 * de barras o velas. El dólar sirve para pasar a pesos las acciones de EE.UU. Contrato público: lo
 * usa Cumbre (D41, D42).
 */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const serie = serieDe(params);
  if (!serie) return Response.json({ error: "Serie desconocida" }, { status: 404 });
  const dias = Math.min(DIAS_MAXIMOS, Math.max(5, Number(params.get("dias")) || DIAS_POR_DEFECTO));

  try {
    const { sesiones } = await obtenerSerie(serie.simbolo, "2y");
    const desde = new Date(Date.now() - dias * 86_400_000).toISOString().slice(0, 10);
    return Response.json(
      {
        mercado: serie.mercado,
        ticker: serie.ticker,
        moneda: serie.moneda,
        velas: velasAjustadas(
          sesiones.filter((s) => s.fecha >= desde),
          // Solo Santiago trae la apertura pegada al mínimo (D43).
          { descartarAperturaEnExtremo: serie.mercado === "chile" },
        ),
      },
      { headers: { "Cache-Control": "public, s-maxage=600, stale-while-revalidate=86400" } },
    );
  } catch (error) {
    console.error("[velas]", error instanceof Error ? error.message : error);
    return Response.json({ error: "La fuente no respondió" }, { status: 502 });
  }
}
