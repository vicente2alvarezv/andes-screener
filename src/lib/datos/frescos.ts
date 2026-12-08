import type { MercadoId } from "@/config/mercados";
import type { Fundamentales } from "@/lib/providers/tipos";
import type { FilaVariacion } from "./filas";
import type { RespuestaMercado } from "./mercado";

/**
 * Cada cuánto se renuevan los precios en vivo mientras la bolsa está abierta (D55, D56): los que
 * pide Cumbre con `?fresco=1` y los que la tabla de Andes pide a `/api/precios` al mismo ritmo. Es
 * una sola petición por mercado a la cotización de Yahoo (todas las acciones juntas), sin importar
 * cuánta gente mire: 12 por minuto para EE.UU. y 4 para Chile. Chile va más lento porque Yahoo lo
 * entrega con unos 20 minutos de retraso y no cambia más que una vez por minuto.
 */
export const SEGUNDOS_FRESCO: Record<MercadoId, number> = { internacional: 5, chile: 15 };

/** Con la bolsa cerrada, los mismos precios se guardan 2 minutos. */
export const SEGUNDOS_CERRADA = 120;

export type PrecioFresco = Pick<
  Fundamentales,
  "simbolo" | "precio" | "horaPrecio" | "estadoMercado"
>;

/** Variación con un precio más nuevo sobre la misma base: (nuevo / anterior) × (1 + v) − 1. */
export function variacionConPrecio(
  variacion: number | null,
  anterior: number | null,
  nuevo: number,
): number | null {
  if (variacion === null || anterior === null || anterior <= 0) return null;
  return (nuevo / anterior) * (1 + variacion) - 1;
}

/** El precio fresco solo reemplaza al guardado si es posterior; nunca retrocede ni inventa. */
function esMasNuevo(
  fresco: PrecioFresco,
  fila: FilaVariacion,
): fresco is PrecioFresco & {
  precio: number;
  horaPrecio: string;
} {
  if (fresco.precio === null || fresco.precio <= 0 || fresco.horaPrecio === null) return false;
  return fila.horaPrecio === null || Date.parse(fresco.horaPrecio) > Date.parse(fila.horaPrecio);
}

/**
 * Pone encima del resultado normal los últimos precios de la fuente: precio, hora y variación de
 * cada acción (misma base del periodo), y la hora de actualización. El mapa de calor (`plato`) y
 * los indicadores siguen con su ritmo normal. Solo en la moneda nativa: con otra, la variación
 * también depende del tipo de cambio, que aquí no se renueva.
 */
export function aplicarPreciosFrescos<T extends Omit<RespuestaMercado, "generadoEn">>(
  datos: T,
  frescos: readonly PrecioFresco[],
  nativa: string,
): T {
  if (datos.moneda !== nativa || frescos.length === 0) return datos;
  const porSimbolo = new Map(frescos.map((f) => [f.simbolo, f]));
  const nuevas = new Map<string, number | null>();
  const filas = datos.filas.map((fila) => {
    const fresco = porSimbolo.get(fila.simbolo);
    if (!fresco || !esMasNuevo(fresco, fila)) return fila;
    const variacion = variacionConPrecio(fila.variacion, fila.precio, fresco.precio);
    nuevas.set(fila.ticker, fila.precio);
    return { ...fila, precio: fresco.precio, horaPrecio: fresco.horaPrecio, variacion };
  });
  if (nuevas.size === 0) return datos;
  const hoy = datos.hoy.map((h) => {
    const anterior = nuevas.get(h.ticker);
    const fila = filas.find((f) => f.ticker === h.ticker);
    if (anterior === undefined || !fila?.precio) return h;
    return { ...h, variacion: variacionConPrecio(h.variacion, anterior, fila.precio) };
  });
  const horas = filas.map((f) => f.horaPrecio).filter((h): h is string => h !== null);
  return {
    ...datos,
    filas,
    hoy,
    actualizadoEn: horas.length
      ? horas.reduce((a, b) => (Date.parse(b) > Date.parse(a) ? b : a))
      : datos.actualizadoEn,
    sinDatos: filas.filter((f) => f.variacion === null).length,
  };
}
