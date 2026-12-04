import { cacheLife, io } from "next/cache";
import { FUTUROS, GRUPO_TECNOLOGICAS, TECNOLOGICAS } from "@/config/futuros";
import { UNIVERSO_USA } from "@/config/universo-usa";
import { fechaEnZona } from "@/lib/providers/reparacion";
import type { Fundamentales, PrecioDelDia } from "@/lib/providers/tipos";
import { proveedorYahoo } from "@/lib/providers/yahoo";
import type { TarjetaIndicador } from "./indicadores";
import { obtenerFundamentales } from "./series";

/** Una acción que se transó después del cierre o antes de la apertura. */
export interface AccionFueraDeHorario {
  ticker: string;
  simbolo: string;
  nombreCorto: string;
  precio: number;
  /** Frente al último cierre de la bolsa, como fracción. */
  variacion: number;
}

export interface RespuestaFuturos {
  tarjetas: TarjetaIndicador[];
  /** Último precio de un futuro (ISO), para saber si se están transando. */
  ultimoPrecio: string | null;
  estadoBolsa: string | null;
  momento: "antes" | "despues" | null;
  suben: AccionFueraDeHorario[];
  bajan: AccionFueraDeHorario[];
  consultadoEn: string;
}

const CANTIDAD = 6;

/** Mayores alzas y caídas fuera de horario. Pura. */
export function moverseFueraDeHorario(
  empresas: readonly { ticker: string; simboloYahoo: string; nombreCorto: string }[],
  cotizaciones: ReadonlyMap<string, Fundamentales>,
): { suben: AccionFueraDeHorario[]; bajan: AccionFueraDeHorario[] } {
  const filas = empresas.flatMap((e) => {
    const c = cotizaciones.get(e.simboloYahoo);
    if (!c?.fueraDeHorario || !c.precio) return [];
    const { precio } = c.fueraDeHorario;
    return [
      {
        ticker: e.ticker,
        simbolo: e.simboloYahoo,
        nombreCorto: e.nombreCorto,
        precio,
        variacion: precio / c.precio - 1,
      },
    ];
  });
  // Menos de 0,01 % se vería como "0,00%": no es un movimiento.
  const orden = filas
    .filter((f) => Math.abs(f.variacion) >= 0.0001)
    .sort((a, b) => b.variacion - a.variacion);
  return {
    suben: orden.filter((f) => f.variacion > 0).slice(0, CANTIDAD),
    bajan: orden
      .filter((f) => f.variacion < 0)
      .reverse()
      .slice(0, CANTIDAD),
  };
}

const fechaChile = (iso: string) => fechaEnZona(Date.parse(iso) / 1000, "America/Santiago");

/**
 * Tarjeta de una acción que se sigue las 24 horas. Con la bolsa abierta compara con el cierre de ayer;
 * cuando cierra, el precio de fuera de horario con el último cierre. Pura.
 */
export function tarjetaTecnologica(
  empresa: { ticker: string; nombreCorto: string },
  cotizacion: Fundamentales | undefined,
  precios: readonly PrecioDelDia[] | null,
): TarjetaIndicador {
  const fuera = cotizacion?.fueraDeHorario ?? null;
  const valor = fuera?.precio ?? cotizacion?.precio ?? null;
  const hora = fuera?.hora ?? cotizacion?.horaPrecio ?? null;
  const referencia = (fuera ? cotizacion?.precio : cotizacion?.cierreAnterior) ?? null;
  // Fuera de horario, la línea parte en el cierre: solo entran los precios posteriores.
  const desde = fuera && cotizacion?.horaPrecio ? Date.parse(cotizacion.horaPrecio) : 0;
  const tramo = (precios ?? []).filter((p) => p.hora >= desde).map((p) => p.precio);
  return {
    codigo: empresa.ticker,
    nombre: empresa.nombreCorto,
    detalle:
      fuera?.momento === "antes"
        ? "Antes de la apertura"
        : fuera
          ? "Después del cierre"
          : "En la bolsa",
    grupo: GRUPO_TECNOLOGICAS,
    unidad: "USD",
    decimales: 2,
    neutro: false,
    valor,
    fecha: hora ? fechaChile(hora) : null,
    hora,
    variacion: valor && referencia ? valor / referencia - 1 : null,
    cambioPuntosBase: null,
    aproximada: false,
    trayectoria: referencia && tramo.length > 0 ? [referencia, ...tramo] : null,
    motivo: valor ? null : "Fuente no disponible, reintentando",
  };
}

async function futurosCacheados(): Promise<RespuestaFuturos> {
  "use cache: remote";
  cacheLife({ stale: 60, revalidate: 120, expire: 24 * 3600 });
  const tecnologicas = TECNOLOGICAS.flatMap((t) => UNIVERSO_USA.find((e) => e.ticker === t) ?? []);
  const [futuros, acciones, trayectorias, trayectoriasTec] = await Promise.all([
    obtenerFundamentales(FUTUROS.map((f) => f.simbolo)),
    obtenerFundamentales(UNIVERSO_USA.map((e) => e.simboloYahoo)).catch(() => []),
    Promise.all(
      FUTUROS.map((f) => proveedorYahoo.obtenerPreciosDelDia(f.simbolo).catch(() => null)),
    ),
    Promise.all(
      tecnologicas.map((e) =>
        proveedorYahoo.obtenerPreciosDelDia(e.simboloYahoo, true).catch(() => null),
      ),
    ),
  ]);
  const porSimbolo = new Map(futuros.map((c) => [c.simbolo, c]));
  const deFuturos = FUTUROS.map((f, i): TarjetaIndicador => {
    const c = porSimbolo.get(f.simbolo);
    const precios = trayectorias[i];
    return {
      codigo: f.simbolo,
      nombre: f.nombre,
      detalle: f.detalle,
      grupo: f.grupo,
      unidad: f.unidad,
      decimales: f.decimales,
      neutro: false,
      valor: c?.precio ?? null,
      fecha: c?.horaPrecio ? fechaChile(c.horaPrecio) : null,
      hora: c?.horaPrecio ?? null,
      variacion: c?.precio && c.cierreAnterior ? c.precio / c.cierreAnterior - 1 : null,
      cambioPuntosBase: null,
      aproximada: false,
      // Parte en el cierre anterior: la línea termina arriba o abajo igual que el porcentaje.
      trayectoria:
        precios && c?.cierreAnterior ? [c.cierreAnterior, ...precios.map((p) => p.precio)] : null,
      motivo: c?.precio ? null : "Fuente no disponible, reintentando",
    };
  });
  if (deFuturos.every((t) => t.valor === null)) throw new Error("La fuente no entregó futuros");

  const cotizaciones = new Map(acciones.map((c) => [c.simbolo, c]));
  const deAcciones = tecnologicas.map((e, i) =>
    tarjetaTecnologica(e, cotizaciones.get(e.simboloYahoo), trayectoriasTec[i] ?? null),
  );
  const deIndices = deFuturos.filter((t) => t.grupo === "Bolsa de EE.UU.");
  return {
    tarjetas: [...deIndices, ...deAcciones, ...deFuturos.filter((t) => !deIndices.includes(t))],
    ultimoPrecio:
      deFuturos
        .flatMap((t) => t.hora ?? [])
        .sort()
        .at(-1) ?? null,
    estadoBolsa: acciones.find((c) => c.estadoMercado)?.estadoMercado ?? null,
    momento: acciones.find((c) => c.fueraDeHorario)?.fueraDeHorario?.momento ?? null,
    ...moverseFueraDeHorario(UNIVERSO_USA, cotizaciones),
    consultadoEn: new Date().toISOString(),
  };
}

/** Futuros y acciones de EE.UU. fuera de horario; `null` si la fuente no respondió. */
export async function obtenerFuturos(): Promise<{
  datos: RespuestaFuturos | null;
  ahora: number;
}> {
  await io();
  let datos: RespuestaFuturos | null = null;
  try {
    datos = await futurosCacheados();
  } catch (error) {
    console.error("[futuros]", error instanceof Error ? error.message : error);
  }
  return { datos, ahora: Date.now() };
}
