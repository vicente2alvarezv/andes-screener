import {
  AFP,
  FONDOS,
  FUTUROS,
  INVERSIONES,
  MERCADOS,
  type MercadoId,
  type OpcionMenuId,
} from "@/config/mercados";
import { esPeriodo, PERIODO_POR_DEFECTO, type Periodo } from "@/config/periodos";

/**
 * Parámetros que sobreviven al cambiar de mercado. Los filtros (sector, orden…)
 * no se arrastran porque cada mercado tiene sus propios sectores y empresas.
 */
const PARAMS_COMPARTIDOS = ["periodo", "vista", "color", "moneda"] as const;

/** Lo mínimo que se necesita leer de la URL: sirve para URLSearchParams y ReadonlyURLSearchParams. */
export type ParamsLectura = Pick<URLSearchParams, "get" | "toString">;

export function leerPeriodo(params: ParamsLectura | null | undefined): Periodo {
  const valor = params?.get("periodo");
  return esPeriodo(valor) ? valor : PERIODO_POR_DEFECTO;
}

function conQuery(ruta: string, params: URLSearchParams): string {
  const query = params.toString();
  return query ? `${ruta}?${query}` : ruta;
}

/** URL del otro mercado conservando solo el periodo y la vista. */
export function hrefMercado(mercado: MercadoId, params: ParamsLectura | null | undefined): string {
  const siguiente = new URLSearchParams();
  for (const clave of PARAMS_COMPARTIDOS) {
    const valor = params?.get(clave);
    if (valor) siguiente.set(clave, valor);
  }
  if (siguiente.get("periodo") === PERIODO_POR_DEFECTO) siguiente.delete("periodo");
  return conQuery(MERCADOS[mercado].ruta, siguiente);
}

/** URL de una opción del menú principal. */
export function hrefSeccion(
  seccion: OpcionMenuId,
  params: ParamsLectura | null | undefined,
): string {
  if (seccion === INVERSIONES.id) return INVERSIONES.ruta;
  if (seccion === FONDOS.id) return FONDOS.ruta;
  if (seccion === AFP.id) return AFP.ruta;
  return seccion === FUTUROS.id ? FUTUROS.ruta : hrefMercado(seccion, params);
}

/**
 * Misma página cambiando un solo parámetro; `null` (o el valor por defecto) lo quita de la URL.
 */
export function hrefConParam(
  pathname: string,
  params: ParamsLectura | null | undefined,
  clave: string,
  valor: string | null,
  porDefecto?: string,
): string {
  const siguiente = new URLSearchParams(params?.toString() ?? "");
  if (valor === null || valor === porDefecto) siguiente.delete(clave);
  else siguiente.set(clave, valor);
  return conQuery(pathname, siguiente);
}

/**
 * Misma página con otro periodo. El periodo por defecto no se escribe en la URL
 * para que los enlaces compartidos queden limpios (`/chile` en vez de `/chile?periodo=1D`).
 */
export function hrefPeriodo(
  pathname: string,
  params: ParamsLectura | null | undefined,
  periodo: Periodo,
): string {
  const siguiente = new URLSearchParams(params?.toString() ?? "");
  if (periodo === PERIODO_POR_DEFECTO) siguiente.delete("periodo");
  else siguiente.set("periodo", periodo);
  return conQuery(pathname, siguiente);
}
