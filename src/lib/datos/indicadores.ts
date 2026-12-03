import type { Indicador } from "@/config/indicadores";
import type { Periodo } from "@/config/periodos";
import { fechaBaseCalendario } from "@/lib/calculos/fechas-base";
import { calcularVariacion, calcularVariacionDesde } from "@/lib/calculos/variaciones";
import { fechaEnZona } from "@/lib/providers/reparacion";
import type { SerieDiaria } from "@/lib/providers/tipos";
import { trayectoriaDeTramo } from "./filas";

export interface TarjetaIndicador {
  codigo: string;
  nombre: string;
  detalle: string;
  grupo: Indicador["grupo"];
  unidad: Indicador["unidad"];
  decimales: number;
  neutro: boolean;
  /** Último valor disponible; `null` si no hay fuente o falló. */
  valor: number | null;
  /** Fecha (AAAA-MM-DD) del último valor. */
  fecha: string | null;
  /** Hora (ISO) de la última cotización, si es del mismo día que `fecha`. */
  hora: string | null;
  /** Variación como fracción. En las tasas es `null`: se usa `cambioPuntosBase`. */
  variacion: number | null;
  /** Cambio de una tasa en puntos base (0,01 punto porcentual = 1 pb). */
  cambioPuntosBase: number | null;
  aproximada: boolean;
  trayectoria: number[] | null;
  /** Texto para el usuario cuando falta la variación o el valor. */
  motivo: string | null;
}

const MOTIVOS: Record<string, string> = {
  "historia-insuficiente": "Sin historia suficiente para este periodo",
  "sin-datos": "Sin datos",
  "rango-invalido": "Periodo inválido",
};

/** Hora de la cotización solo si cae el mismo día del último dato (si no, sería engañosa). */
function horaDelDia(serie: SerieDiaria, fecha: string): string | null {
  const hora = serie.horaUltimoPrecio;
  if (!hora) return null;
  const segundos = Date.parse(hora) / 1000;
  return fechaEnZona(segundos, serie.zonaHoraria) === fecha ? hora : null;
}

/**
 * Arma la tarjeta de un indicador con su variación en el periodo. Función pura.
 *
 * En 1D manda `cierreAnterior` (de la cotización): la serie diaria de Yahoo trae cierres malos en
 * monedas y futuros. El 3 dic 2026 daba cobre +1,68 % (real +0,22 %) y dólar +0,22 % (real +0,86 %).
 */
export function calcularIndicador(
  definicion: Indicador,
  serie: SerieDiaria | null,
  periodo: Periodo,
  cierreAnterior: number | null = null,
): TarjetaIndicador {
  const base = {
    codigo: definicion.codigo,
    nombre: definicion.nombre,
    detalle: definicion.detalle,
    grupo: definicion.grupo,
    unidad: definicion.unidad,
    decimales: definicion.decimales,
    neutro: definicion.neutro ?? false,
  };
  const vacia = {
    valor: null,
    fecha: null,
    hora: null,
    variacion: null,
    cambioPuntosBase: null,
    aproximada: false,
    trayectoria: null,
  };
  if (!definicion.fuente) {
    return { ...base, ...vacia, motivo: definicion.motivoSinFuente ?? "Sin fuente disponible" };
  }
  const ultima = serie?.sesiones.at(-1) ?? null;
  if (!serie || !ultima) {
    return { ...base, ...vacia, motivo: "Fuente no disponible, reintentando" };
  }

  const resultado = definicion.calendario
    ? calcularVariacionDesde(serie.sesiones, fechaBaseCalendario(ultima.fecha, periodo))
    : calcularVariacion(serie.sesiones, periodo);
  // En 1D la trayectoria del periodo serían dos puntos: se muestra el último mes como contexto.
  const n = serie.sesiones.length;
  const tramoGrafico =
    periodo === "1D" ? { indiceBase: Math.max(0, n - 22), indiceFin: n - 1 } : null;
  const esTasa = definicion.unidad === "tasa";
  const deCotizacion = periodo === "1D" && cierreAnterior ? cierreAnterior : null;
  const tarjeta: TarjetaIndicador = {
    ...base,
    valor: ultima.cierre,
    fecha: ultima.fecha,
    hora: horaDelDia(serie, ultima.fecha),
    variacion: resultado.ok && !esTasa ? resultado.variacion : null,
    cambioPuntosBase:
      resultado.ok && esTasa
        ? Math.round((resultado.fin.cierre - resultado.base.cierre) * 100)
        : null,
    aproximada: resultado.ok ? resultado.aproximada : Boolean(ultima.aproximada),
    trayectoria: tramoGrafico
      ? trayectoriaDeTramo(serie.sesiones, tramoGrafico)
      : resultado.ok
        ? trayectoriaDeTramo(serie.sesiones, resultado.tramo)
        : null,
    motivo: resultado.ok ? null : (MOTIVOS[resultado.motivo] ?? "Sin datos"),
  };
  if (!deCotizacion) return tarjeta;
  return {
    ...tarjeta,
    variacion: esTasa ? null : ultima.cierre / deCotizacion - 1,
    cambioPuntosBase: esTasa ? Math.round((ultima.cierre - deCotizacion) * 100) : null,
    aproximada: false,
    motivo: null,
  };
}
