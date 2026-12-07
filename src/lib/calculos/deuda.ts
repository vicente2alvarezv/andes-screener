import type { InversionFondo } from "./fondos";

/**
 * Cómo es la deuda de un fondo (bonos y depósitos): quién la emite, cuándo vence, en qué moneda y
 * con qué clasificación de riesgo. Sale de la cartera que el fondo informa a la CMF; no hay
 * precios diarios gratuitos de los bonos chilenos, así que esto describe la cartera, no su valor.
 */

export interface Tramo {
  id: string;
  nombre: string;
  /** % de la deuda del fondo que cubre ese desglose (suman 100). */
  porcentaje: number;
}

export interface PerfilDeuda {
  /** % del fondo en bonos y depósitos. */
  total: number;
  emisor: Tramo[];
  plazo: Tramo[];
  moneda: Tramo[];
  clasificacion: Tramo[];
  /** Años que faltan, en promedio ponderado, para que venza su deuda nacional. */
  plazoPromedio: number | null;
}

/** Debajo de esto el fondo casi no tiene deuda y el panel no aporta. */
const MINIMO_DEUDA = 5;

const QUIEN_EMITE: Record<string, { id: string; nombre: string }> = {
  ...Object.fromEntries(
    ["BTU", "BTP", "BCU", "PDBC", "BEC", "BR"].map((t) => [
      t,
      { id: "estado", nombre: "Estado y Banco Central" },
    ]),
  ),
  ...Object.fromEntries(
    ["BB", "BU", "LH", "BH", "BBNEE"].map((t) => [t, { id: "bancos", nombre: "Bonos de bancos" }]),
  ),
  ...Object.fromEntries(
    ["DPC", "DPL"].map((t) => [t, { id: "depositos", nombre: "Depósitos en bancos" }]),
  ),
  ...Object.fromEntries(
    ["BE", "PE", "BS", "BNEE", "BVL"].map((t) => [t, { id: "empresas", nombre: "Empresas" }]),
  ),
};

/** Nombre de cada tipo de instrumento de la Circular 1333, para leer la cartera. */
export const NOMBRE_TIPO: Record<string, string> = {
  BTU: "Bono de la Tesorería en UF",
  BTP: "Bono de la Tesorería en pesos",
  BCU: "Bono del Banco Central en UF",
  PDBC: "Pagaré del Banco Central",
  BEC: "Bono del Estado en el exterior",
  BB: "Bono bancario",
  BU: "Bono subordinado bancario",
  LH: "Letra hipotecaria",
  BH: "Bono hipotecario",
  BBNEE: "Bono de banco chileno en el exterior",
  DPC: "Depósito a plazo",
  DPL: "Depósito a plazo",
  BE: "Bono de empresa",
  PE: "Efecto de comercio",
  BS: "Bono securitizado",
  BNEE: "Bono de empresa chilena en el exterior",
  CFM: "Cuota de fondo mutuo",
  CFI: "Cuota de fondo de inversión",
};

/**
 * Emisores de deuda más comunes, por RUT. Cada uno se verificó con sus nemotécnicos en la cartera
 * de noviembre de 2026 (FNBCI, BSTD, FNEST…). Los demás se muestran sin nombre: mejor eso que
 * adivinar.
 */
const EMISORES: Record<string, string> = {
  "60805000": "Tesorería",
  "97029000": "Banco Central",
  "97004000": "Banco de Chile",
  "97006000": "BCI",
  "97036000": "Santander",
  "97080000": "BICE",
  "97018000": "Scotiabank",
  "97023000": "Itaú",
  "97041000": "Itaú",
  "97030000": "BancoEstado",
  "99500410": "Consorcio",
  "76362099": "BTG Pactual",
  "97011000": "Banco Internacional",
  "82878900": "Coopeuch",
  "97951000": "HSBC",
  "96509660": "Banco Falabella",
  "97947000": "Banco Ripley",
};

export const nombreEmisor = (rut: string): string | null => EMISORES[rut] ?? null;

const MONEDAS: Record<string, string> = { UF: "En UF", $$: "En pesos", PROM: "En dólares" };

function tramoClasificacion(clasificacion: string | null): { id: string; nombre: string } {
  if (clasificacion === null) return { id: "estado", nombre: "Estado (no se clasifica)" };
  if (["AAA", "AA", "A", "N-1"].includes(clasificacion)) {
    return { id: clasificacion, nombre: clasificacion };
  }
  if (/^N-\d$/.test(clasificacion)) return { id: "N-2+", nombre: "N-2 o menor" };
  return { id: "BBB-", nombre: "BBB o menor" };
}

const ORDEN_CLASIFICACION = ["estado", "AAA", "AA", "A", "BBB-", "N-1", "N-2+"];

const TRAMOS_PLAZO = [
  { id: "1", nombre: "Hasta 1 año", hasta: 1 },
  { id: "3", nombre: "1 a 3 años", hasta: 3 },
  { id: "5", nombre: "3 a 5 años", hasta: 5 },
  { id: "10", nombre: "5 a 10 años", hasta: 10 },
  { id: "10+", nombre: "Más de 10 años", hasta: Infinity },
];

/** Último día del mes de la cartera: "2026-10" → "2026-10-31". */
export function cierreDeMes(periodo: string): string {
  const [año, mes] = periodo.split("-").map(Number);
  const dia = new Date(Date.UTC(año!, mes!, 0)).getUTCDate();
  return `${periodo}-${String(dia).padStart(2, "0")}`;
}

const años = (desde: string, hasta: string) =>
  (Date.parse(hasta) - Date.parse(desde)) / (365.25 * 86_400_000);

/** Suma por tramo y lo pasa a % del total; ordenado según `orden` o de mayor a menor. */
function aTramos(
  pesos: Map<string, { nombre: string; peso: number }>,
  orden?: readonly string[],
): Tramo[] {
  const total = [...pesos.values()].reduce((s, t) => s + t.peso, 0);
  if (total <= 0) return [];
  const tramos = [...pesos.entries()].map(([id, t]) => ({
    id,
    nombre: t.nombre,
    porcentaje: Number(((t.peso / total) * 100).toFixed(1)),
  }));
  return orden
    ? tramos.sort((a, b) => orden.indexOf(a.id) - orden.indexOf(b.id))
    : tramos.sort((a, b) => b.porcentaje - a.porcentaje);
}

function sumar(
  mapa: Map<string, { nombre: string; peso: number }>,
  id: string,
  nombre: string,
  peso: number,
) {
  const actual = mapa.get(id);
  mapa.set(id, { nombre, peso: (actual?.peso ?? 0) + peso });
}

/** Perfil de la deuda del fondo a la fecha de su cartera; `null` si casi no tiene deuda. */
export function perfilDeuda(
  inversiones: readonly InversionFondo[],
  fechaCorte: string,
): PerfilDeuda | null {
  const deuda = inversiones.filter(
    (i) => (i.grupo === "bonos" || i.grupo === "depositos") && i.porcentaje > 0,
  );
  const total = deuda.reduce((s, i) => s + i.porcentaje, 0);
  if (total < MINIMO_DEUDA) return null;

  const emisor = new Map<string, { nombre: string; peso: number }>();
  const plazo = new Map<string, { nombre: string; peso: number }>();
  const moneda = new Map<string, { nombre: string; peso: number }>();
  const clasificacion = new Map<string, { nombre: string; peso: number }>();
  let pesoConPlazo = 0;
  let añosPonderados = 0;

  for (const i of deuda) {
    const quien = i.deuda
      ? (QUIEN_EMITE[i.tipo] ?? { id: "otros", nombre: "Otros" })
      : { id: "extranjero", nombre: "Emisores extranjeros" };
    sumar(emisor, quien.id, quien.nombre, i.porcentaje);
    if (!i.deuda) continue;

    const { vencimiento, unidad } = i.deuda;
    if (vencimiento) {
      const faltan = Math.max(0, años(fechaCorte, vencimiento));
      const tramo = TRAMOS_PLAZO.find((t) => faltan <= t.hasta)!;
      sumar(plazo, tramo.id, tramo.nombre, i.porcentaje);
      pesoConPlazo += i.porcentaje;
      añosPonderados += faltan * i.porcentaje;
    }
    const nombreMoneda = (unidad && MONEDAS[unidad]) ?? "En otra moneda";
    sumar(moneda, nombreMoneda, nombreMoneda, i.porcentaje);
    const c = tramoClasificacion(i.deuda.clasificacion);
    sumar(clasificacion, c.id, c.nombre, i.porcentaje);
  }

  return {
    total: Number(total.toFixed(1)),
    emisor: aTramos(emisor),
    plazo: aTramos(
      plazo,
      TRAMOS_PLAZO.map((t) => t.id),
    ),
    moneda: aTramos(moneda),
    clasificacion: aTramos(clasificacion, ORDEN_CLASIFICACION),
    plazoPromedio: pesoConPlazo > 0 ? Number((añosPonderados / pesoConPlazo).toFixed(1)) : null,
  };
}

const MESES_CORTOS = [
  "ene",
  "feb",
  "mar",
  "abr",
  "may",
  "jun",
  "jul",
  "ago",
  "sept",
  "oct",
  "nov",
  "dic",
];

/** Título y detalle legibles de una inversión: "Depósito a plazo BCI" · "vence mar 2027 · pesos". */
export function describirInversion(i: InversionFondo): { titulo: string; detalle: string[] } {
  const tipo = NOMBRE_TIPO[i.tipo];
  if (!i.deuda) {
    return {
      titulo: i.nombre ?? i.nemotecnico,
      detalle: tipo ? [tipo, i.nemotecnico] : [i.nemotecnico],
    };
  }
  const emisor = nombreEmisor(i.deuda.rutEmisor);
  // "Bono de la Tesorería" ya dice quién emite.
  const titulo = tipo
    ? emisor && !/Tesorería|Banco Central|Estado/.test(tipo)
      ? `${tipo} ${emisor}`
      : tipo
    : i.nemotecnico;
  const detalle: string[] = [];
  if (i.deuda.vencimiento) {
    const [año, mes] = i.deuda.vencimiento.split("-").map(Number);
    detalle.push(`vence ${MESES_CORTOS[mes! - 1]} ${año}`);
  }
  const moneda = i.deuda.unidad ? MONEDAS[i.deuda.unidad] : undefined;
  if (moneda) detalle.push(moneda.replace("En ", "en "));
  if (i.deuda.clasificacion) detalle.push(i.deuda.clasificacion);
  detalle.push(i.nemotecnico);
  return { titulo, detalle };
}
