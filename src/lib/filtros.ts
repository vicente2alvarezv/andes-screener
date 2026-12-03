import { SECTORES_CHILE, type SectorChile } from "@/config/universo-chile";
import type { FilaVariacion } from "@/lib/datos/filas";

/** Sector de `?sector=`; cualquier valor desconocido equivale a "todos". */
export function leerSector(valor: string | null): SectorChile | null {
  return (SECTORES_CHILE as readonly string[]).includes(valor ?? "")
    ? (valor as SectorChile)
    : null;
}

export function filtrarPorSector(
  filas: readonly FilaVariacion[],
  sector: SectorChile | null,
): FilaVariacion[] {
  return sector ? filas.filter((f) => f.sector === sector) : [...filas];
}
