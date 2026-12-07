import {
  AFPS,
  TIPOS_FONDO,
  type AfpId,
  type CarteraAfp,
  type CarteraFondo,
  type PuntoCuota,
  type Rentabilidad,
  type RentabilidadMensual,
  type TipoFondo,
} from "@/lib/providers/sp-afp";

export type SeriesCuota = Record<TipoFondo, Map<AfpId, PuntoCuota[]> | null>;

export interface FondoAfp {
  tipo: TipoFondo;
  /** Último valor confirmado de esta AFP para este fondo. */
  cuota: PuntoCuota | null;
  /** Patrimonio en la fecha común a las 7 AFP, para compararlas en el mismo día. */
  patrimonioComun: number | null;
  rentabilidad: Rentabilidad | null;
  cartera: CarteraFondo | null;
  /** Valor cuota semanal del último año, del más antiguo al más reciente. */
  serie: { fecha: string; valorCuota: number }[];
}

export interface ResumenAfp {
  id: AfpId;
  nombre: string;
  /** Suma del patrimonio de sus cinco fondos en la fecha común, en pesos. */
  patrimonio: number | null;
  fondos: FondoAfp[];
}

export interface SistemaAfp {
  /** Fecha común de los valores cuota por fondo (la SP confirma a ritmos distintos por AFP). */
  fechaComun: Record<TipoFondo, string | null>;
  rentabilidad:
    | (Pick<RentabilidadMensual, "periodo" | "rotulos"> & {
        sistema: Record<TipoFondo, Rentabilidad>;
      })
    | null;
  cartera: { fecha: string; total: Record<TipoFondo, CarteraFondo> } | null;
  afps: ResumenAfp[];
}

/** La fecha más reciente en que todas las AFP tienen valor confirmado. */
export function ultimaFechaComun(series: ReadonlyMap<AfpId, readonly PuntoCuota[]>): string | null {
  let comun: string | null = null;
  for (const afp of AFPS) {
    const serie = series.get(afp.id);
    const ultima = serie?.at(-1)?.fecha;
    if (!ultima) return null;
    if (comun === null || ultima < comun) comun = ultima;
  }
  return comun;
}

/** El último punto en o antes de `fecha`. */
export function puntoHasta(serie: readonly PuntoCuota[], fecha: string): PuntoCuota | null {
  for (let i = serie.length - 1; i >= 0; i--) if (serie[i]!.fecha <= fecha) return serie[i]!;
  return null;
}

const restarDias = (fecha: string, dias: number) => {
  const d = new Date(`${fecha}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - dias);
  return d.toISOString().slice(0, 10);
};

/**
 * Un punto por semana del último año, contando hacia atrás desde el último dato. Se cuenta por
 * fecha y no por fila: al CSV le faltan algunos días.
 */
export function serieSemanal(
  serie: readonly PuntoCuota[],
  dias = 365,
): { fecha: string; valorCuota: number }[] {
  const ultimo = serie.at(-1);
  if (!ultimo) return [];
  const limite = restarDias(ultimo.fecha, dias);
  const puntos: { fecha: string; valorCuota: number }[] = [];
  let objetivo = ultimo.fecha;
  for (let i = serie.length - 1; i >= 0 && serie[i]!.fecha >= limite; i--) {
    if (serie[i]!.fecha > objetivo) continue;
    puntos.push({ fecha: serie[i]!.fecha, valorCuota: serie[i]!.valorCuota });
    objetivo = restarDias(serie[i]!.fecha, 7);
  }
  return puntos.reverse();
}

/** Junta las tres estadísticas de la SP en una ficha por AFP. Lo que falta queda en `null`. */
export function armarSistema(
  cuotas: SeriesCuota,
  rentabilidad: RentabilidadMensual | null,
  carteras: Record<TipoFondo, CarteraAfp> | null,
): SistemaAfp {
  const fechaComun = Object.fromEntries(
    TIPOS_FONDO.map((t) => [t, cuotas[t] ? ultimaFechaComun(cuotas[t]) : null]),
  ) as Record<TipoFondo, string | null>;

  const afps = AFPS.map((afp): ResumenAfp => {
    const fondos = TIPOS_FONDO.map((tipo): FondoAfp => {
      const serie = cuotas[tipo]?.get(afp.id) ?? [];
      const comun = fechaComun[tipo];
      return {
        tipo,
        cuota: serie.at(-1) ?? null,
        patrimonioComun: comun ? (puntoHasta(serie, comun)?.patrimonio ?? null) : null,
        rentabilidad: rentabilidad?.porFondo[tipo][afp.id] ?? null,
        cartera: carteras?.[tipo].porAfp[afp.id] ?? null,
        serie: serieSemanal(serie),
      };
    });
    const patrimonios = fondos.map((f) => f.patrimonioComun);
    return {
      id: afp.id,
      nombre: afp.nombre,
      patrimonio: patrimonios.every((p) => p !== null)
        ? patrimonios.reduce<number>((s, p) => s + p!, 0)
        : null,
      fondos,
    };
  });

  return {
    fechaComun,
    rentabilidad: rentabilidad && {
      periodo: rentabilidad.periodo,
      rotulos: rentabilidad.rotulos,
      sistema: Object.fromEntries(
        TIPOS_FONDO.map((t) => [t, rentabilidad.porFondo[t].sistema]),
      ) as Record<TipoFondo, Rentabilidad>,
    },
    cartera: carteras
      ? {
          fecha: carteras.A.fecha,
          total: Object.fromEntries(
            TIPOS_FONDO.map((t) => [t, carteras[t].porAfp.total]),
          ) as Record<TipoFondo, CarteraFondo>,
        }
      : null,
    afps,
  };
}
