import { cacheLife } from "next/cache";
import {
  descargarListadoAafm,
  descargarRetornos,
  descargarUltimaFecha,
  FUENTE_AAFM,
  type RentabilidadFondo,
} from "@/lib/providers/aafm";
import { ErrorFuente } from "@/lib/providers/tipos";
import { mapearConLimite } from "./series";

/** Pedidos a la vez al comparador: son ~430 fondos, uno por pedido, una vez al día. */
const PEDIDOS_A_LA_VEZ = 10;

export interface RentabilidadesFondos {
  fuente: { nombre: string; url: string };
  /** Último día con datos en el comparador. */
  fecha: string | null;
  fondos: RentabilidadFondo[];
}

/**
 * Rentabilidad de cada fondo mutuo según la AAFM (D48). Se calcula una vez al día y, si el
 * comparador falla, se sigue sirviendo la última que llegó bien (un error no queda en caché).
 */
export async function obtenerRentabilidadesFondos(): Promise<RentabilidadesFondos> {
  "use cache: remote";
  cacheLife({ stale: 3600, revalidate: 24 * 3600, expire: 7 * 24 * 3600 });
  const inicio = Date.now();
  const [listado, fecha] = await Promise.all([
    descargarListadoAafm(),
    descargarUltimaFecha().catch(() => null),
  ]);
  let fallidos = 0;
  const leidos = await mapearConLimite(listado, PEDIDOS_A_LA_VEZ, (fondo) =>
    descargarRetornos(fondo).catch((error: unknown) => {
      fallidos += 1;
      console.error("[aafm]", error instanceof Error ? error.message : error);
      return null;
    }),
  );
  // Con muchos pedidos caídos el ranking quedaría sesgado: mejor no mostrarlo.
  if (fallidos > listado.length * 0.1) {
    throw new ErrorFuente(
      FUENTE_AAFM.nombre,
      "retornos",
      `${fallidos} de ${listado.length} fallaron`,
    );
  }
  const fondos = leidos.filter((f): f is RentabilidadFondo => f !== null);
  console.info(`[aafm] ${fondos.length} fondos en ${Date.now() - inicio} ms`);
  return {
    fuente: { nombre: "AAFM, con datos de RiskAmerica", url: FUENTE_AAFM.url },
    fecha,
    fondos,
  };
}
