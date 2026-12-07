import type { Indicador } from "@/config/indicadores";
import { PERIODOS } from "@/config/periodos";
import { NOMBRE_BREVE } from "@/config/relieve";
import { SESIONES_SEIS_MESES } from "@/config/fondos";
import { calcularSorpresa } from "@/lib/calculos/sorpresa";
import { calcularVariacion, calcularVariacionSesiones } from "@/lib/calculos/variaciones";
import type { Fundamentales, SerieDiaria } from "@/lib/providers/tipos";
import type { Empresa } from "@/types/mercado";
import { calcularIndicador, type TarjetaIndicador } from "./indicadores";

/**
 * Lo que dibuja el plato giratorio. Trae el cambio de todos los periodos (en el orden de `PERIODOS`):
 * así, al elegir otro, el plato responde al instante, sin esperar al servidor.
 */
export interface Pieza {
  id: string;
  /** Símbolo en Yahoo, para su enlace. */
  simbolo: string;
  nombre: string;
  /** Nombre corto para bloques chicos. */
  breve: string | null;
  grupo: string;
  /** Capitalización, que define el tamaño del bloque. Sin ella la pieza no entra al plato. */
  peso: number | null;
  /** Cambio como fracción; `null` sin dato. */
  variacion: (number | null)[];
  /** El mismo movimiento en desviaciones típicas (idea 1). */
  sorpresa: (number | null)[];
  /** Cambio en 6 meses (126 sesiones): solo lo usa el mapa de los fondos mutuos (D47). */
  seisMeses: number | null;
}

export interface IndicePlato {
  nombre: string;
  /** Fecha (AAAA-MM-DD) del último valor. */
  fecha: string | null;
  variacion: (number | null)[];
  aproximada: boolean[];
}

export interface DatosPlato {
  piezas: Pieza[];
  /** Índice oficial del mercado, para el titular. */
  indice: IndicePlato | null;
  /** Por periodo: algún cambio usa el último precio transado en vez del cierre (D22). */
  aproximadas: boolean[];
}

function calcularPieza(
  empresa: Empresa,
  serie: SerieDiaria | null,
  fundamentales: Fundamentales | null,
): { pieza: Pieza; aproximada: boolean[] } {
  const sesiones = serie?.sesiones ?? [];
  const cambios = PERIODOS.map((periodo) => calcularVariacion(sesiones, periodo));
  const seisMeses = calcularVariacionSesiones(sesiones, SESIONES_SEIS_MESES);
  const pieza: Pieza = {
    id: empresa.ticker,
    simbolo: empresa.simboloYahoo,
    nombre: empresa.nombreCorto,
    // En EE.UU. la gente reconoce el ticker; en Chile, el nombre.
    breve: empresa.bolsa ? empresa.ticker : (NOMBRE_BREVE[empresa.ticker] ?? null),
    grupo: empresa.sector,
    peso: fundamentales?.capitalizacion ?? null,
    variacion: cambios.map((c) => (c.ok ? c.variacion : null)),
    sorpresa: cambios.map((c) => {
      const sorpresa = c.ok ? calcularSorpresa(sesiones, c.tramo) : null;
      return sorpresa?.ok ? Number(sorpresa.z.toFixed(3)) : null;
    }),
    seisMeses: seisMeses.ok ? seisMeses.variacion : null,
  };
  return { pieza, aproximada: cambios.map((c) => c.ok && c.aproximada) };
}

/** Arma el plato de un mercado a partir de las series que ya se pidieron. Función pura. */
export function calcularPlato(
  universo: readonly Empresa[],
  series: readonly (SerieDiaria | null)[],
  fundamentales: ReadonlyMap<string, Fundamentales>,
  indice: { definicion: Indicador; serie: SerieDiaria | null } | null,
): DatosPlato {
  const calculadas = universo.map((empresa, i) =>
    calcularPieza(empresa, series[i] ?? null, fundamentales.get(empresa.simboloYahoo) ?? null),
  );
  const tarjetas =
    indice?.serie &&
    PERIODOS.map((periodo) =>
      calcularIndicador(
        indice.definicion,
        indice.serie,
        periodo,
        fundamentales.get(indice.definicion.simbolo ?? "")?.cierreAnterior ?? null,
      ),
    );
  return {
    piezas: calculadas.map((c) => c.pieza),
    indice: tarjetas
      ? {
          nombre: indice.definicion.nombre,
          fecha: tarjetas[0]?.fecha ?? null,
          variacion: tarjetas.map((t) => t.variacion),
          aproximada: tarjetas.map((t) => t.aproximada),
        }
      : null,
    aproximadas: PERIODOS.map((_, p) => calculadas.some((c) => c.aproximada[p])),
  };
}

/** Los futuros no tienen tamaño de mercado comparable: todos los bloques son iguales. */
export function platoDeFuturos(tarjetas: readonly TarjetaIndicador[]): DatosPlato {
  const principal = tarjetas[0];
  return {
    piezas: tarjetas.map((t) => ({
      id: t.codigo,
      simbolo: t.codigo,
      nombre: t.nombre,
      breve: NOMBRE_BREVE[t.codigo] ?? null,
      grupo: t.grupo,
      peso: 1,
      variacion: [t.variacion],
      sorpresa: [],
      seisMeses: null,
    })),
    indice: principal
      ? {
          nombre: principal.nombre,
          fecha: principal.fecha,
          variacion: [principal.variacion],
          aproximada: [principal.aproximada],
        }
      : null,
    aproximadas: [],
  };
}
