export const MERCADO_IDS = ["chile", "internacional"] as const;
export type MercadoId = (typeof MERCADO_IDS)[number];

export interface Mercado {
  id: MercadoId;
  /** Nombre corto para el selector del header. */
  nombre: string;
  /** Título de la página del mercado. */
  titulo: string;
  ruta: `/${MercadoId}`;
  moneda: "CLP" | "USD";
  zonaHoraria: string;
  bolsas: string;
  indicePrincipal: string;
  /** Tecla que lleva a este mercado (sin modificadores). */
  atajo: string;
}

export const MERCADOS: Record<MercadoId, Mercado> = {
  chile: {
    id: "chile",
    nombre: "Chile",
    titulo: "Mercado chileno",
    ruta: "/chile",
    moneda: "CLP",
    zonaHoraria: "America/Santiago",
    bolsas: "Bolsa de Santiago",
    indicePrincipal: "MSCI IPSA",
    atajo: "c",
  },
  internacional: {
    id: "internacional",
    nombre: "Estados Unidos",
    titulo: "Mercado de Estados Unidos",
    ruta: "/internacional",
    moneda: "USD",
    zonaHoraria: "America/New_York",
    bolsas: "NYSE y Nasdaq",
    indicePrincipal: "S&P 500",
    atajo: "i",
  },
};

/** Sección de futuros: va en el mismo menú, pero no es un mercado con su universo de acciones. */
export const FUTUROS = {
  id: "futuros",
  nombre: "Futuros",
  titulo: "Futuros de Estados Unidos",
  ruta: "/futuros",
  atajo: "f",
} as const;

/** Fondos mutuos chilenos: qué hay dentro de cada uno, según la cartera informada a la CMF (D45). */
export const FONDOS = {
  id: "fondos",
  nombre: "Fondos",
  titulo: "Fondos mutuos",
  ruta: "/fondos",
  atajo: "o",
} as const;

/** AFP: las 7 administradoras y sus fondos A a E, con datos de la Superintendencia de Pensiones (D46). */
export const AFP = {
  id: "afp",
  nombre: "AFP",
  titulo: "AFP y fondos de pensiones",
  ruta: "/afp",
  atajo: "a",
} as const;

export type SeccionId = MercadoId | typeof FUTUROS.id;

export const MERCADO_POR_DEFECTO: MercadoId = "chile";

export function esMercadoId(valor: unknown): valor is MercadoId {
  return typeof valor === "string" && (MERCADO_IDS as readonly string[]).includes(valor);
}

/** Lista propia de cada persona, en el mismo menú. */
/** Cumbre: el sitio hermano donde vive el optimizador de portafolios (D41). */
export const CUMBRE_URL = "https://andes-portafolio.vercel.app";

/**
 * La opción del menú se llama "Cumbre" y lleva a su portafolio (D53); `/mis-inversiones` redirige
 * ahí para los enlaces antiguos. El id sigue siendo "inversiones" para no romper atajos ni URLs.
 */
export const INVERSIONES = {
  id: "inversiones",
  nombre: "Cumbre",
  titulo: "Cumbre: junta tus acciones y fondos en un portafolio y mira cómo bajar el riesgo",
  ruta: `${CUMBRE_URL}/portafolio`,
  atajo: "m",
} as const;

/** Abre Cumbre con una acción ya agregada al portafolio. */
/**
 * Si Cumbre ya sabe agregar fondos con `?agregar=fondo:RUN` (solo dígitos, sin serie). Cumbre lo
 * publicó en a1a396e (2026-12-08); un RUN que no conoce lo ignora y limpia la URL.
 */
export const CUMBRE_ACEPTA_FONDOS = true;

export const enlaceAgregar = (clave: string) =>
  `${INVERSIONES.ruta}?agregar=${encodeURIComponent(clave)}`;

/** Opciones del menú principal. */
export type OpcionMenuId = SeccionId | typeof FONDOS.id | typeof AFP.id | typeof INVERSIONES.id;

/** Devuelve el mercado al que pertenece una ruta (`/chile/SQM-B` → `chile`). */
export function mercadoDesdeRuta(pathname: string | null): MercadoId | null {
  const primerSegmento = pathname?.split("/")[1];
  return esMercadoId(primerSegmento) ? primerSegmento : null;
}

/** Qué opción del menú corresponde a una ruta (`/fondos/8142` → Fondos). */
export function opcionDesdeRuta(ruta: string | null): OpcionMenuId | null {
  for (const seccion of [FONDOS, AFP]) {
    if (ruta === seccion.ruta || ruta?.startsWith(seccion.ruta + "/")) return seccion.id;
  }
  return [FUTUROS, INVERSIONES].find((s) => s.ruta === ruta)?.id ?? mercadoDesdeRuta(ruta);
}
