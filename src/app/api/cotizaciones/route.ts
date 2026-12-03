import { esPeriodo, PERIODO_POR_DEFECTO } from "@/config/periodos";
import { obtenerMercadoChile } from "@/lib/datos/mercado-chile";
import type { Moneda } from "@/types/mercado";

const MONEDAS: Record<string, Moneda> = { local: "CLP", clp: "CLP", usd: "USD", uf: "UF" };

/**
 * GET /api/cotizaciones?mercado=chile&periodo=1M&moneda=usd
 * Variaciones reales del periodo para todo el universo del mercado. Nunca rellena: una acción sin
 * datos viene con `variacion: null` y su motivo.
 */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const mercado = params.get("mercado") ?? "chile";
  const periodoParam = params.get("periodo") ?? PERIODO_POR_DEFECTO;
  const moneda = MONEDAS[params.get("moneda") ?? "local"];

  if (!esPeriodo(periodoParam) || !moneda) {
    return Response.json({ error: "Parámetros inválidos" }, { status: 400 });
  }
  if (mercado !== "chile") {
    return Response.json({ error: "El mercado internacional llega en la Fase 3" }, { status: 404 });
  }

  const datos = await obtenerMercadoChile(periodoParam, moneda);
  return Response.json({ ...datos, generadoEn: new Date().toISOString() });
}
