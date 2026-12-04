import { esMercadoId, type MercadoId } from "@/config/mercados";

/**
 * Los portafolios de cada persona, guardados solo en su navegador. Nada de esto llega al servidor. Si
 * el navegador bloquea el almacenamiento, duran lo que dure la pestaña.
 */
const CLAVE = "andes:portafolios";
/** Primera versión: una sola lista sin nombre. Se convierte en el primer portafolio. */
const CLAVE_ANTERIOR = "andes:inversiones";

export const NOMBRE_INICIAL = "Mi portafolio";
export const LARGO_NOMBRE = 30;

export type ClaveInversion = `${MercadoId}:${string}`;

export interface Inversion {
  clave: ClaveInversion;
  /** En pesos; `null` si la persona no lo ingresó. */
  monto: number | null;
}

export interface Portafolio {
  id: number;
  nombre: string;
  inversiones: Inversion[];
}

export interface Portafolios {
  lista: Portafolio[];
  /** `id` del que se está viendo. */
  activo: number;
}

export const claveInversion = (mercado: MercadoId, ticker: string): ClaveInversion =>
  `${mercado}:${ticker}`;

function desdeJson(crudo: string | null): unknown {
  try {
    return JSON.parse(crudo ?? "null");
  } catch {
    return null;
  }
}

/** Descarta cualquier cosa que no sea una inversión, sin botar el resto. */
function validarInversiones(datos: unknown): Inversion[] {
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

const limpiarNombre = (nombre: unknown) =>
  (typeof nombre === "string" ? nombre.trim().slice(0, LARGO_NOMBRE).trim() : "") || NOMBRE_INICIAL;

/** Lee lo guardado. Siempre hay al menos un portafolio. Pura. */
export function leerPortafolios(crudo: string | null, anterior: string | null = null): Portafolios {
  const datos = desdeJson(crudo) as { lista?: unknown; activo?: unknown } | null;
  const guardados = Array.isArray(datos?.lista) ? (datos.lista as Partial<Portafolio>[]) : [];
  const lista = guardados
    .filter((p) => p !== null && typeof p === "object")
    .map((p, i) => ({
      id: i + 1,
      nombre: limpiarNombre(p.nombre),
      inversiones: validarInversiones(p.inversiones),
    }));
  if (lista.length === 0) {
    const inversiones = validarInversiones(desdeJson(anterior));
    return { lista: [{ id: 1, nombre: NOMBRE_INICIAL, inversiones }], activo: 1 };
  }
  const posicion = guardados.findIndex((p) => p?.id === datos?.activo);
  return { lista, activo: lista[posicion]?.id ?? lista[0]!.id };
}

export function alternarInversion(lista: readonly Inversion[], clave: ClaveInversion): Inversion[] {
  return lista.some((i) => i.clave === clave)
    ? lista.filter((i) => i.clave !== clave)
    : [...lista, { clave, monto: null }];
}

/** Agrega un portafolio y lo deja a la vista. Pura. */
export function agregarPortafolio(
  p: Portafolios,
  nombre: string,
  inversiones: Inversion[] = [],
): Portafolios {
  const id = Math.max(...p.lista.map((x) => x.id)) + 1;
  return { lista: [...p.lista, { id, nombre: limpiarNombre(nombre), inversiones }], activo: id };
}

/** Quita el portafolio activo. Si era el único, queda uno vacío. Pura. */
export function quitarActivo(p: Portafolios): Portafolios {
  const lista = p.lista.filter((x) => x.id !== p.activo);
  return lista.length > 0 ? { lista, activo: lista[0]!.id } : leerPortafolios(null);
}

/** Lo que se escribe en un campo de monto (`1.500.000`) a pesos; `null` si no hay un número. Pura. */
export function leerMonto(texto: string): number | null {
  const monto = Number(texto.replace(/\D/g, "").slice(0, 13));
  return monto > 0 ? monto : null;
}

// Estado compartido por toda la página (para useSyncExternalStore).
let actual: Portafolios | null = null;
const oyentes = new Set<() => void>();
const avisar = () => oyentes.forEach((oyente) => oyente());

function leerDelNavegador(): Portafolios {
  try {
    return leerPortafolios(
      window.localStorage.getItem(CLAVE),
      window.localStorage.getItem(CLAVE_ANTERIOR),
    );
  } catch {
    return leerPortafolios(null);
  }
}

export function obtenerPortafolios(): Portafolios {
  actual ??= leerDelNavegador();
  return actual;
}

export const portafolioActivo = (p: Portafolios): Portafolio =>
  p.lista.find((x) => x.id === p.activo) ?? p.lista[0]!;

/** Otra pestaña cambió los portafolios. */
function alCambiarOtraPestana(e: StorageEvent) {
  if (e.key !== CLAVE && e.key !== null) return;
  actual = leerDelNavegador();
  avisar();
}

export function suscribirPortafolios(oyente: () => void): () => void {
  oyentes.add(oyente);
  // Agregar dos veces la misma función no la duplica.
  window.addEventListener("storage", alCambiarOtraPestana);
  return () => {
    oyentes.delete(oyente);
    if (oyentes.size === 0) window.removeEventListener("storage", alCambiarOtraPestana);
  };
}

function guardar(portafolios: Portafolios): void {
  actual = portafolios;
  try {
    window.localStorage.setItem(CLAVE, JSON.stringify(portafolios));
  } catch {
    // Sin almacenamiento (modo privado estricto): viven en esta pestaña.
  }
  avisar();
}

function cambiarActivo(cambio: (p: Portafolio) => Portafolio): void {
  const p = obtenerPortafolios();
  guardar({ ...p, lista: p.lista.map((x) => (x.id === p.activo ? cambio(x) : x)) });
}

export const verPortafolio = (id: number) => guardar({ ...obtenerPortafolios(), activo: id });

export const crearPortafolio = (nombre: string, inversiones?: Inversion[]) =>
  guardar(agregarPortafolio(obtenerPortafolios(), nombre, inversiones));

export const borrarPortafolio = () => guardar(quitarActivo(obtenerPortafolios()));

export const renombrarPortafolio = (nombre: string) =>
  cambiarActivo((p) => ({ ...p, nombre: limpiarNombre(nombre) }));

export const cambiarInversion = (clave: ClaveInversion) =>
  cambiarActivo((p) => ({ ...p, inversiones: alternarInversion(p.inversiones, clave) }));

export const cambiarMonto = (clave: ClaveInversion, monto: number | null) =>
  cambiarActivo((p) => ({
    ...p,
    inversiones: p.inversiones.map((i) => (i.clave === clave ? { clave, monto } : i)),
  }));
