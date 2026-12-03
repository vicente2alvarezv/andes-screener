import { esPeriodo, PERIODO_POR_DEFECTO } from "@/config/periodos";
import { filasACsv } from "@/lib/csv";
import { obtenerMercadoChile } from "@/lib/datos/mercado-chile";
import { filtrarPorSector, leerSector } from "@/lib/filtros";
import { leerOrden, ordenarFilas } from "@/lib/orden";
import type { Moneda } from "@/types/mercado";

const MONEDAS: Record<string, Moneda> = { local: "CLP", clp: "CLP", usd: "USD", uf: "UF" };

/**
 * GET /api/cotizaciones?mercado=chile&periodo=1M&moneda=usd
 * Variaciones reales del periodo para todo el universo del mercado. Nunca rellena: una acción sin
 * datos viene con `variacion: null` y su motivo.
 *
 * Con `formato=csv` descarga la tabla (en pesos), respetando `sector` y `orden`.
 */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const mercado = params.get("mercado") ?? "chile";
  const periodoParam = params.get("periodo") ?? PERIODO_POR_DEFECTO;
  const formato = params.get("formato") ?? "json";
  const moneda = MONEDAS[params.get("moneda") ?? "local"];

  if (!esPeriodo(periodoParam) || !moneda || !["json", "csv"].includes(formato)) {
    return Response.json({ error: "Parámetros inválidos" }, { status: 400 });
  }
  if (mercado !== "chile") {
    return Response.json({ error: "El mercado internacional llega en la Fase 3" }, { status: 404 });
  }

  if (formato === "csv") {
    const datos = await obtenerMercadoChile(periodoParam, "CLP");
    const filas = ordenarFilas(
      filtrarPorSector(datos.filas, leerSector(params.get("sector"))),
      leerOrden(params.get("orden")),
    );
    const hoy = new Date().toISOString().slice(0, 10);
    return new Response(filasACsv(filas, periodoParam), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="andes-chile-${periodoParam}-${hoy}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  }

  const datos = await obtenerMercadoChile(periodoParam, moneda);
  return Response.json({ ...datos, generadoEn: new Date().toISOString() });
}
