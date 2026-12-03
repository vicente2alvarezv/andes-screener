import type { Indicador } from "@/config/indicadores";
import type { Periodo } from "@/config/periodos";
import { calcularVariacion } from "@/lib/calculos/variaciones";
import type { SerieDiaria } from "@/lib/providers/tipos";
import { trayectoriaDeTramo } from "./filas";

export interface TarjetaIndicador {
  codigo: string;
  nombre: string;
  detalle: string;
  unidad: Indicador["unidad"];
  decimales: number;
  /** Último valor disponible; `null` si no hay fuente o falló. */
  valor: number | null;
  fecha: string | null;
  variacion: number | null;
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

/** Arma la tarjeta de un indicador con su variación en el periodo. Función pura. */
export function calcularIndicador(
  definicion: Indicador,
  serie: SerieDiaria | null,
  periodo: Periodo,
): TarjetaIndicador {
  const base = {
    codigo: definicion.codigo,
    nombre: definicion.nombre,
    detalle: definicion.detalle,
    unidad: definicion.unidad,
    decimales: definicion.decimales,
  };
  if (!definicion.simbolo) {
    return {
      ...base,
      valor: null,
      fecha: null,
      variacion: null,
      aproximada: false,
      trayectoria: null,
      motivo: definicion.motivoSinFuente ?? "Sin fuente disponible",
    };
  }
  const ultima = serie?.sesiones.at(-1) ?? null;
  if (!serie || !ultima) {
    return {
      ...base,
      valor: null,
      fecha: null,
      variacion: null,
      aproximada: false,
      trayectoria: null,
      motivo: "Fuente no disponible, reintentando",
    };
  }

  const resultado = calcularVariacion(serie.sesiones, periodo);
  // En 1D la trayectoria del periodo serían dos puntos: se muestra el último mes como contexto.
  const n = serie.sesiones.length;
  const tramoGrafico =
    periodo === "1D" ? { indiceBase: Math.max(0, n - 22), indiceFin: n - 1 } : null;
  return {
    ...base,
    valor: ultima.cierre,
    fecha: ultima.fecha,
    variacion: resultado.ok ? resultado.variacion : null,
    aproximada: resultado.ok ? resultado.aproximada : Boolean(ultima.aproximada),
    trayectoria: tramoGrafico
      ? trayectoriaDeTramo(serie.sesiones, tramoGrafico)
      : resultado.ok
        ? trayectoriaDeTramo(serie.sesiones, resultado.tramo)
        : null,
    motivo: resultado.ok ? null : (MOTIVOS[resultado.motivo] ?? "Sin datos"),
  };
}
