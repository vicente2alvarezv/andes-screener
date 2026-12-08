import type { DiaSerie } from "@/lib/providers/aafm";

/**
 * Series de los fondos para Cumbre (D50): retornos semanales alineados con los de las acciones y
 * valor cuota diario. Puras.
 */

/** El valor de la semana tiene que ser de esa misma semana, como en `/api/retornos`. */
const MAX_DIAS = 4;

const DIA_MS = 86_400_000;

export const sumarDias = (fecha: string, dias: number) =>
  new Date(Date.parse(`${fecha}T00:00:00Z`) + dias * DIA_MS).toISOString().slice(0, 10);

/** Último día con dato hasta `fecha`, si no está a más de `MAX_DIAS`; su posición en `dias`. */
function posicionHasta(dias: readonly DiaSerie[], fecha: string): number | null {
  let i = dias.length - 1;
  while (i >= 0 && dias[i]!.fecha > fecha) i--;
  if (i < 0) return null;
  return dias[i]!.fecha >= sumarDias(fecha, -MAX_DIAS) ? i : null;
}

/**
 * Retorno de viernes a viernes, en decimal (0,012 = 1,2 %): valor cuota de un viernes sobre el del
 * anterior, por los dividendos repartidos en medio (cada factor de reparto una vez). `null` si en
 * alguna de las dos semanas no hay valor (el fondo aún no existía o falta el dato).
 */
export function retornosSemanales(
  dias: readonly DiaSerie[],
  viernes: readonly string[],
): (number | null)[] {
  const posiciones = viernes.map((v) => posicionHasta(dias, v));
  return posiciones.slice(1).map((fin, k) => {
    const inicio = posiciones[k];
    if (fin == null || inicio == null || fin <= inicio) return null;
    let repartos = 1;
    for (let i = inicio + 1; i <= fin; i++) repartos *= dias[i]!.factorReparto;
    const retorno = (dias[fin]!.valorCuota / dias[inicio]!.valorCuota) * repartos - 1;
    return Number(retorno.toFixed(5)) + 0;
  });
}

/** Días hábiles (lunes a viernes) entre dos fechas, incluidas. */
export function diasHabiles(desde: string, hasta: string): string[] {
  const dias: string[] = [];
  for (let f = desde; f <= hasta; f = sumarDias(f, 1)) {
    const semana = new Date(`${f}T00:00:00Z`).getUTCDay();
    if (semana !== 0 && semana !== 6) dias.push(f);
  }
  return dias;
}

/** Valor cuota de cada fecha pedida, con 6 cifras significativas; `null` si ese día no hay dato. */
export function valoresEn(dias: readonly DiaSerie[], fechas: readonly string[]): (number | null)[] {
  const porFecha = new Map(dias.map((d) => [d.fecha, d.valorCuota]));
  return fechas.map((f) => {
    const valor = porFecha.get(f);
    return valor === undefined ? null : Number(valor.toPrecision(6));
  });
}

export interface Trimestre {
  inicio: string;
  fin: string;
  /** Ya terminó antes de `hoy`: sus datos no cambian. */
  cerrado: boolean;
}

/**
 * Trimestres de calendario que cubren de `desde` a `hasta`. Empiezan siempre el primer día del
 * trimestre (así la llave de la caché no cambia cada semana) y el último se corta en `hasta`. Un
 * trimestre tiene a lo más 92 días: cabe en una página de 100 filas de la AAFM.
 */
export function trimestresEntre(desde: string, hasta: string): Trimestre[] {
  const trimestres: Trimestre[] = [];
  let [año, mes] = desde.split("-").map(Number) as [number, number];
  mes = Math.floor((mes - 1) / 3) * 3 + 1;
  for (;;) {
    const inicioTrimestre = `${año}-${String(mes).padStart(2, "0")}-01`;
    if (inicioTrimestre > hasta) break;
    const finTrimestre = new Date(Date.UTC(año, mes + 2, 0)).toISOString().slice(0, 10);
    trimestres.push({
      inicio: inicioTrimestre,
      fin: finTrimestre > hasta ? hasta : finTrimestre,
      cerrado: finTrimestre <= hasta,
    });
    mes += 3;
    if (mes > 12) {
      mes -= 12;
      año += 1;
    }
  }
  return trimestres;
}
