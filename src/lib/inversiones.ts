import { esMercadoId, type MercadoId } from "@/config/mercados";

/**
 * "Mis inversiones": la lista de cada persona, guardada solo en su navegador. Nada de esto llega al
 * servidor. Si el navegador bloquea el almacenamiento, dura lo que dure la pestaña.
 */
const CLAVE = "andes:inversiones";

export type ClaveInversion = `${MercadoId}:${string}`;

export interface Inversion {
  clave: ClaveInversion;
  /** En pesos; `null` si la persona no lo ingresó. */
  monto: number | null;
}

export const claveInversion = (mercado: MercadoId, ticker: string): ClaveInversion =>
  `${mercado}:${ticker}`;

/** Lee lo guardado y descarta cualquier cosa que no sea una inversión. Pura. */
export function leerInversiones(crudo: string | null): Inversion[] {
  let datos: unknown;
  try {
    datos = JSON.parse(crudo ?? "[]");
  } catch {
    return [];
  }
  if (!Array.isArray(datos)) return [];
  const porClave = new Map<ClaveInversion, Inversion>();
  for (const d of datos as { clave?: unknown; monto?: unknown }[]) {
    if (typeof d?.clave !== "string") continue;
    const [mercado, ticker] = d.clave.split(":");
    if (!esMercadoId(mercado) || !ticker) continue;
    const monto =
      typeof d.monto === "number" && Number.isFinite(d.monto) && d.monto > 0 ? d.monto : null;
    const clave = claveInversion(mercado, ticker);
    if (!porClave.has(clave)) porClave.set(clave, { clave, monto });
  }
  return [...porClave.values()];
}

export function alternarInversion(lista: readonly Inversion[], clave: ClaveInversion): Inversion[] {
  return lista.some((i) => i.clave === clave)
    ? lista.filter((i) => i.clave !== clave)
    : [...lista, { clave, monto: null }];
}

/** Lo que se escribe en un campo de monto (`1.500.000`) a pesos; `null` si no hay un número. Pura. */
export function leerMonto(texto: string): number | null {
  const monto = Number(texto.replace(/\D/g, "").slice(0, 13));
  return monto > 0 ? monto : null;
}

// Estado compartido por toda la página (para useSyncExternalStore).
let actual: Inversion[] | null = null;
const oyentes = new Set<() => void>();
const avisar = () => oyentes.forEach((oyente) => oyente());

function leerDelNavegador(): Inversion[] {
  try {
    return leerInversiones(window.localStorage.getItem(CLAVE));
  } catch {
    return [];
  }
}

export function obtenerInversiones(): Inversion[] {
  actual ??= leerDelNavegador();
  return actual;
}

/** Otra pestaña cambió la lista. */
function alCambiarOtraPestana(e: StorageEvent) {
  if (e.key !== CLAVE && e.key !== null) return;
  actual = leerDelNavegador();
  avisar();
}

export function suscribirInversiones(oyente: () => void): () => void {
  oyentes.add(oyente);
  // Agregar dos veces la misma función no la duplica.
  window.addEventListener("storage", alCambiarOtraPestana);
  return () => {
    oyentes.delete(oyente);
    if (oyentes.size === 0) window.removeEventListener("storage", alCambiarOtraPestana);
  };
}

function guardar(lista: Inversion[]): void {
  actual = lista;
  try {
    window.localStorage.setItem(CLAVE, JSON.stringify(lista));
  } catch {
    // Sin almacenamiento (modo privado estricto): la lista vive en esta pestaña.
  }
  avisar();
}

export const cambiarInversion = (clave: ClaveInversion) =>
  guardar(alternarInversion(obtenerInversiones(), clave));

export const cambiarMonto = (clave: ClaveInversion, monto: number | null) =>
  guardar(obtenerInversiones().map((i) => (i.clave === clave ? { clave, monto } : i)));
