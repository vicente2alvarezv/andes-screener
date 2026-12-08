import { esMercadoId } from "@/config/mercados";
import { preciosFrescosCacheados } from "@/lib/datos/mercado";

/**
 * GET /api/precios?mercado=internacional
 * Solo el último precio y su hora de cada acción, para que la tabla de Andes los muestre en vivo
 * (D56). La tabla lo pide cada 5 s (EE.UU.) o 15 s (Chile): la CDN de Vercel lo guarda 1 s y el
 * servidor pregunta a Yahoo una vez cada 5 s (EE.UU.) o 15 s (Chile), mire quien mire.
 */
export async function GET(request: Request) {
  const mercado = new URL(request.url).searchParams.get("mercado") ?? "";
  if (!esMercadoId(mercado)) {
    return Response.json({ error: "Mercado desconocido" }, { status: 404 });
  }
  try {
    const lista = await preciosFrescosCacheados(mercado);
    const precios: Record<string, [number, string]> = {};
    for (const p of lista) {
      if (p.precio !== null && p.horaPrecio !== null) precios[p.simbolo] = [p.precio, p.horaPrecio];
    }
    return Response.json(
      { abierta: lista.some((p) => p.estadoMercado === "REGULAR"), precios },
      { headers: { "Cache-Control": "public, max-age=0, s-maxage=1, stale-while-revalidate=5" } },
    );
  } catch (error) {
    // La tabla se queda con los últimos precios que tenía: nunca se rellena nada.
    console.error("[precios]", error instanceof Error ? error.message : error);
    return Response.json(
      { error: "Fuente no disponible" },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
