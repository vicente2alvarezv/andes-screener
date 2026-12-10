import type { Periodo } from "@/config/periodos";
import { convertirSerie, type TiposDeCambio } from "@/lib/calculos/monedas";
import { calcularSorpresa, volumenRelativo } from "@/lib/calculos/sorpresa";
import { calcularVariacion, type Tramo } from "@/lib/calculos/variaciones";
import type { Fundamentales, SerieDiaria } from "@/lib/providers/tipos";
import type { Empresa, Moneda, MonedaNativa, Sesion, TipoInstrumento } from "@/types/mercado";

export type MotivoSinDato =
  | "fuente-no-disponible"
  | "sin-datos"
  | "historia-insuficiente"
  | "rango-invalido"
  | "sin-tipo-de-cambio";

/** Una acción con su variación en el periodo. Todo valor ausente lleva su motivo. */
export interface FilaVariacion {
  ticker: string;
  /** Símbolo en Yahoo y bolsa de EE.UU. (si aplica), para los enlaces de la ficha. */
  simbolo: string;
  bolsa: string | null;
  nombre: string;
  nombreCorto: string;
  sector: string;
  /** Acción o ETF (D57): los ETF van aparte en el screener. */
  tipo: TipoInstrumento;
  /** Qué sigue un ETF, en una frase; `null` en las acciones. */
  descripcion: string | null;
  /** Precio en la moneda nativa (en la tabla nunca se convierte, ver idea 3). */
  precio: number | null;
  horaPrecio: string | null;
  variacion: number | null;
  motivo: MotivoSinDato | null;
  fechaBase: string | null;
  fechaFin: string | null;
  sesiones: number | null;
  /** Sorpresa en σ (idea 1); `null` si no hay historia suficiente. */
  sorpresa: number | null;
  volumenRelativo: number | null;
  /** Monto transado en el periodo, en moneda nativa (Σ cierre × volumen). */
  montoTransado: number | null;
  /** Cierres ajustados del periodo (muestreados), para el mini gráfico. */
  trayectoria: number[] | null;
  /** La variación usa al menos un cierre reconstruido con datos intradía (D22): se muestra "≈". */
  aproximada: boolean;
  capitalizacion: number | null;
  pu: number | null;
  dividendYield: number | null;
  minimo52: number | null;
  maximo52: number | null;
}

export interface Conversion {
  origen: MonedaNativa;
  destino: Moneda;
  tipos: TiposDeCambio | null;
}

/** Reduce una serie a como máximo `maximo` puntos, conservando el primero y el último. */
export function muestrear(valores: readonly number[], maximo: number): number[] {
  if (valores.length <= maximo) return [...valores];
  const paso = (valores.length - 1) / (maximo - 1);
  return Array.from({ length: maximo }, (_, i) => valores[Math.round(i * paso)]!);
}

/** Cierres ajustados del tramo, base incluida, para dibujar la trayectoria del periodo. */
export function trayectoriaDeTramo(sesiones: readonly Sesion[], tramo: Tramo, maximo = 60) {
  const valores = sesiones
    .slice(tramo.indiceBase, tramo.indiceFin + 1)
    .map((s) => s.cierreAjustado);
  // Seis cifras bastan para un mini gráfico y alivianan lo que se guarda y se envía.
  return valores.length >= 2
    ? muestrear(valores, maximo).map((v) => Number(v.toPrecision(6)))
    : null;
}

function montoDelTramo(sesiones: readonly Sesion[], tramo: Tramo): number {
  return sesiones
    .slice(tramo.indiceBase + 1, tramo.indiceFin + 1)
    .reduce((suma, s) => suma + s.cierre * s.volumen, 0);
}

/** Diferencia desde la que un cierre anterior distinto se toma como un reparto aún no ajustado. */
const UMBRAL_REPARTO = 0.03;

/**
 * Reparto que Yahoo todavía no ajusta en la historia (D57). El día que un ETF paga un reparto
 * grande (los apalancados lo hacen en diciembre), la cotización ya trae el cierre anterior ajustado
 * pero la historia no: AAPU mostraba −19,6 % un día en que bajó 6,1 %. Si el cierre anterior
 * oficial difiere más de 3 % del penúltimo cierre de la historia, se ajustan los cierres anteriores
 * por ese factor, como Yahoo lo hará después. Antes de la apertura (el último cierre de la historia
 * es el cierre anterior oficial) no se toca nada. Función pura.
 */
export function ajustarRepartoPendiente(
  sesiones: readonly Sesion[],
  cierreAnterior: number | null,
): readonly Sesion[] {
  const ultima = sesiones.at(-1);
  const penultima = sesiones.at(-2);
  if (!cierreAnterior || cierreAnterior <= 0 || !ultima || !penultima) return sesiones;
  // El último cierre ya es el cierre anterior oficial: hoy no hay barra todavía.
  if (Math.abs(ultima.cierre / cierreAnterior - 1) < 0.005) return sesiones;
  const factor = cierreAnterior / penultima.cierre;
  if (Math.abs(factor - 1) <= UMBRAL_REPARTO) return sesiones;
  return sesiones.map((s, i) =>
    i === sesiones.length - 1 ? s : { ...s, cierreAjustado: s.cierreAjustado * factor },
  );
}

/** Arma la fila de una acción a partir de su serie (o `null` si la fuente falló). Función pura. */
export function calcularFila(
  empresa: Empresa,
  serie: SerieDiaria | null,
  periodo: Periodo,
  conversion: Conversion,
  fundamentales: Fundamentales | null = null,
): FilaVariacion {
  const base = {
    ticker: empresa.ticker,
    simbolo: empresa.simboloYahoo,
    bolsa: empresa.bolsa ?? null,
    nombre: empresa.nombre,
    nombreCorto: empresa.nombreCorto,
    sector: empresa.sector,
    tipo: empresa.tipo ?? "accion",
    descripcion: empresa.descripcion ?? null,
    precio: serie?.sesiones.at(-1)?.cierre ?? null,
    horaPrecio: serie?.horaUltimoPrecio ?? null,
    capitalizacion: fundamentales?.capitalizacion ?? null,
    pu: fundamentales?.pu ?? null,
    dividendYield: fundamentales?.dividendYield ?? null,
    minimo52: fundamentales?.minimo52 ?? null,
    maximo52: fundamentales?.maximo52 ?? null,
  };
  const vacia = (motivo: MotivoSinDato): FilaVariacion => ({
    ...base,
    variacion: null,
    motivo,
    fechaBase: null,
    fechaFin: null,
    sesiones: null,
    sorpresa: null,
    volumenRelativo: null,
    montoTransado: null,
    trayectoria: null,
    aproximada: false,
  });

  if (!serie) return vacia("fuente-no-disponible");

  let sesiones =
    empresa.tipo === "etf"
      ? ajustarRepartoPendiente(serie.sesiones, fundamentales?.cierreAnterior ?? null)
      : serie.sesiones;
  if (conversion.origen !== conversion.destino) {
    if (!conversion.tipos) return vacia("sin-tipo-de-cambio");
    sesiones = convertirSerie(sesiones, conversion.origen, conversion.destino, conversion.tipos);
  }

  const resultado = calcularVariacion(sesiones, periodo);
  if (!resultado.ok) return vacia(resultado.motivo);

  const sorpresa = calcularSorpresa(sesiones, resultado.tramo);
  // El monto transado se mide siempre en moneda nativa, sobre la serie original.
  const tramoOriginal = calcularVariacion(serie.sesiones, periodo);
  return {
    ...base,
    variacion: resultado.variacion,
    motivo: null,
    fechaBase: resultado.base.fecha,
    fechaFin: resultado.fin.fecha,
    sesiones: resultado.sesiones,
    sorpresa: sorpresa.ok ? sorpresa.z : null,
    volumenRelativo: volumenRelativo(sesiones, resultado.tramo),
    montoTransado: tramoOriginal.ok ? montoDelTramo(serie.sesiones, tramoOriginal.tramo) : null,
    trayectoria: periodo === "1D" ? null : trayectoriaDeTramo(sesiones, resultado.tramo, 30),
    aproximada: resultado.aproximada,
  };
}

/** Lo que necesita la ficha de una acción: se envía al navegador, así que va lo justo. */
export type FilaFicha = Pick<
  FilaVariacion,
  | "ticker"
  | "simbolo"
  | "bolsa"
  | "nombre"
  | "sector"
  | "tipo"
  | "descripcion"
  | "precio"
  | "horaPrecio"
  | "variacion"
  | "aproximada"
  | "motivo"
  | "sorpresa"
  | "capitalizacion"
  | "pu"
  | "dividendYield"
  | "minimo52"
  | "maximo52"
>;

export function paraFicha(f: FilaVariacion): FilaFicha {
  return {
    ticker: f.ticker,
    simbolo: f.simbolo,
    bolsa: f.bolsa,
    nombre: f.nombre,
    sector: f.sector,
    tipo: f.tipo,
    descripcion: f.descripcion,
    precio: f.precio,
    horaPrecio: f.horaPrecio,
    variacion: f.variacion,
    aproximada: f.aproximada,
    motivo: f.motivo,
    sorpresa: f.sorpresa,
    capitalizacion: f.capitalizacion,
    pu: f.pu,
    dividendYield: f.dividendYield,
    minimo52: f.minimo52,
    maximo52: f.maximo52,
  };
}
