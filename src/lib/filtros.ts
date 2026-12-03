import type { FilaVariacion } from "@/lib/datos/filas";

/** Sector de `?sector=`; cualquier valor desconocido equivale a "todos". */
export function leerSector(valor: string | null, sectores: readonly string[]): string | null {
  return valor !== null && sectores.includes(valor) ? valor : null;
}

export function filtrarPorSector(
  filas: readonly FilaVariacion[],
  sector: string | null,
): FilaVariacion[] {
  return sector ? filas.filter((f) => f.sector === sector) : [...filas];
}
