import type { Periodo } from "@/config/periodos";
import type { EmpresaChile } from "@/config/universo-chile";
import { convertirSerie, type TiposDeCambio } from "@/lib/calculos/monedas";
import { calcularSorpresa, volumenRelativo } from "@/lib/calculos/sorpresa";
import { calcularVariacion } from "@/lib/calculos/variaciones";
import type { SerieDiaria } from "@/lib/providers/tipos";
import type { Moneda, MonedaNativa } from "@/types/mercado";

export type MotivoSinDato =
  | "fuente-no-disponible"
  | "sin-datos"
  | "historia-insuficiente"
  | "rango-invalido"
  | "sin-tipo-de-cambio";

/** Una acción con su variación en el periodo. Todo valor ausente lleva su motivo. */
export interface FilaVariacion {
  ticker: string;
  nombre: string;
  nombreCorto: string;
  sector: string;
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
  /** La variación usa al menos un cierre reconstruido con datos intradía (D22): se muestra "≈". */
  aproximada: boolean;
}

export interface Conversion {
  origen: MonedaNativa;
  destino: Moneda;
  tipos: TiposDeCambio | null;
}

/** Arma la fila de una acción a partir de su serie (o `null` si la fuente falló). Función pura. */
export function calcularFila(
  empresa: EmpresaChile,
  serie: SerieDiaria | null,
  periodo: Periodo,
  conversion: Conversion,
): FilaVariacion {
  const base = {
    ticker: empresa.ticker,
    nombre: empresa.nombre,
    nombreCorto: empresa.nombreCorto,
    sector: empresa.sector,
  };
  const vacia = (motivo: MotivoSinDato): FilaVariacion => ({
    ...base,
    precio: serie?.sesiones.at(-1)?.cierre ?? null,
    horaPrecio: serie?.horaUltimoPrecio ?? null,
    variacion: null,
    motivo,
    fechaBase: null,
    fechaFin: null,
    sesiones: null,
    sorpresa: null,
    volumenRelativo: null,
    aproximada: false,
  });

  if (!serie) return vacia("fuente-no-disponible");

  let sesiones = serie.sesiones;
  if (conversion.origen !== conversion.destino) {
    if (!conversion.tipos) return vacia("sin-tipo-de-cambio");
    sesiones = convertirSerie(sesiones, conversion.origen, conversion.destino, conversion.tipos);
  }

  const resultado = calcularVariacion(sesiones, periodo);
  if (!resultado.ok) return vacia(resultado.motivo);

  const sorpresa = calcularSorpresa(sesiones, resultado.tramo);
  return {
    ...base,
    precio: serie.sesiones.at(-1)?.cierre ?? null,
    horaPrecio: serie.horaUltimoPrecio,
    variacion: resultado.variacion,
    motivo: null,
    fechaBase: resultado.base.fecha,
    fechaFin: resultado.fin.fecha,
    sesiones: resultado.sesiones,
    sorpresa: sorpresa.ok ? sorpresa.z : null,
    volumenRelativo: volumenRelativo(sesiones, resultado.tramo),
    aproximada: resultado.aproximada,
  };
}
