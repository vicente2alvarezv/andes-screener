import type { FilaVariacion } from "@/lib/datos/filas";

/** Columnas por las que se puede ordenar la tabla (`?orden=campo_asc|desc`). */
export const CAMPOS_ORDEN = [
  "ticker",
  "variacion",
  "sorpresa",
  "volumenRelativo",
  "montoTransado",
  "capitalizacion",
  "pu",
  "dividendYield",
] as const;
export type CampoOrden = (typeof CAMPOS_ORDEN)[number];
export type Direccion = "asc" | "desc";
export interface Orden {
  campo: CampoOrden;
  direccion: Direccion;
}

export const ORDEN_POR_DEFECTO: Orden = { campo: "capitalizacion", direccion: "desc" };

export function leerOrden(valor: string | null | undefined): Orden {
  const [campo, direccion] = (valor ?? "").split("_");
  if (
    (CAMPOS_ORDEN as readonly string[]).includes(campo ?? "") &&
    (direccion === "asc" || direccion === "desc")
  ) {
    return { campo: campo as CampoOrden, direccion };
  }
  return ORDEN_POR_DEFECTO;
}

export function escribirOrden(orden: Orden): string {
  return `${orden.campo}_${orden.direccion}`;
}

/** Ordena sin mutar. Los valores ausentes van siempre al final, en cualquier dirección. */
export function ordenarFilas(filas: readonly FilaVariacion[], orden: Orden): FilaVariacion[] {
  const factor = orden.direccion === "asc" ? 1 : -1;
  return [...filas].sort((a, b) => {
    const va = a[orden.campo];
    const vb = b[orden.campo];
    if (va === null && vb === null) return 0;
    if (va === null) return 1;
    if (vb === null) return -1;
    if (typeof va === "string" && typeof vb === "string") return factor * va.localeCompare(vb);
    return factor * ((va as number) - (vb as number));
  });
}
