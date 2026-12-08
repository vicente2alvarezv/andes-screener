import { DEFINICIONES } from "@/config/definiciones";
import { esMercadoId } from "@/config/mercados";
import { esPeriodo, PERIODO_POR_DEFECTO } from "@/config/periodos";
import { filasACsv } from "@/lib/csv";
import { obtenerMercado, obtenerMercadoFresco } from "@/lib/datos/mercado";
import { filtrarPorSector, leerSector } from "@/lib/filtros";
import { leerOrden, ordenarFilas } from "@/lib/orden";
import type { Moneda } from "@/types/mercado";

const MONEDAS: Record<string, Moneda> = { clp: "CLP", usd: "USD", uf: "UF" };

/**
 * GET /api/cotizaciones?mercado=chile&periodo=1M&moneda=usd
 * Variaciones reales del periodo para todo el universo del mercado. Nunca rellena: una acción sin
 * datos viene con `variacion: null` y su motivo.
 *
 * Con `fresco=1`, mismos datos con los últimos precios encima mientras la bolsa está abierta.
 * Con `formato=csv` descarga la tabla (en la moneda del mercado), respetando `sector` y `orden`.
 */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const mercado = params.get("mercado") ?? "chile";
  const periodoParam = params.get("periodo") ?? PERIODO_POR_DEFECTO;
  const formato = params.get("formato") ?? "json";

  if (!esMercadoId(mercado)) {
    return Response.json({ error: "Mercado desconocido" }, { status: 404 });
  }
  const { moneda: nativa, sectores } = DEFINICIONES[mercado];
  const monedaParam = params.get("moneda") ?? "local";
  const moneda = monedaParam === "local" ? nativa : MONEDAS[monedaParam];
  if (!esPeriodo(periodoParam) || !moneda || !["json", "csv"].includes(formato)) {
    return Response.json({ error: "Parámetros inválidos" }, { status: 400 });
  }

  if (formato === "csv") {
    const datos = await obtenerMercado(mercado, periodoParam, nativa);
    const filas = ordenarFilas(
      filtrarPorSector(datos.filas, leerSector(params.get("sector"), sectores)),
      leerOrden(params.get("orden")),
    );
    const hoy = new Date().toISOString().slice(0, 10);
    return new Response(filasACsv(filas, periodoParam, nativa), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="andes-${mercado}-${periodoParam}-${hoy}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  }

  // `fresco=1`: últimos precios encima, renovados cada 15 s (EE.UU.) o 30 s (Chile) con la bolsa
  // abierta (D55). Lo usa el panel en vivo de Cumbre; las páginas de Andes usan el normal.
  const datos =
    params.get("fresco") === "1"
      ? await obtenerMercadoFresco(mercado, periodoParam, moneda)
      : await obtenerMercado(mercado, periodoParam, moneda);
  return Response.json({ ...datos, generadoEn: new Date().toISOString() });
}
