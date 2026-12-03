import { NextResponse, type NextRequest } from "next/server";
import { esMercadoId, MERCADOS, MERCADO_POR_DEFECTO } from "@/config/mercados";
import { COOKIE_MERCADO } from "@/config/site";

/** "/" lleva al último mercado visitado (cookie) o a Chile la primera vez. */
export function proxy(request: NextRequest) {
  const guardado = request.cookies.get(COOKIE_MERCADO)?.value;
  const mercado = esMercadoId(guardado) ? guardado : MERCADO_POR_DEFECTO;
  return NextResponse.redirect(new URL(MERCADOS[mercado].ruta, request.url), 307);
}

export const config = {
  matcher: "/",
};
