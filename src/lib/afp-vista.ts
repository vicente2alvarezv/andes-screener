import { UMBRAL_COLOR_AFP, type PeriodoAfp } from "@/config/afp";
import type { ResumenAfp } from "@/lib/calculos/afp";
import { colorCelda, intensidad } from "@/lib/calculos/heatmap";
import { formatearMontoAbreviado, formatearVariacion } from "@/lib/format";
import type { CarteraFondo, TipoFondo } from "@/lib/providers/sp-afp";

const MESES_LARGOS = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
];

/** "2026-11" → "noviembre de 2026". */
export function textoMesLargo(periodo: string): string {
  const [año, mes] = periodo.split("-").map(Number);
  return `${MESES_LARGOS[(mes ?? 1) - 1]} de ${año}`;
}

/** Rentabilidad publicada en % (7,31) → `+7,31%`. */
export const formatearRentabilidad = (valor: number) => formatearVariacion(valor / 100);

export interface CeldaAfp {
  id: string;
  nombre: string;
  /** Patrimonio del fondo en pesos: el tamaño de la celda. */
  peso: number;
  valor: number | null;
  etiqueta: string;
  color: string;
  descripcion: string;
}

/** Una celda por AFP para el fondo y el periodo elegidos; las que no tienen patrimonio quedan fuera. */
export function celdasMapaAfp(
  afps: readonly ResumenAfp[],
  fondo: TipoFondo,
  periodo: PeriodoAfp,
): CeldaAfp[] {
  return afps.flatMap((afp) => {
    const f = afp.fondos.find((x) => x.tipo === fondo);
    if (!f?.patrimonioComun) return [];
    const valor = f.rentabilidad?.[periodo] ?? null;
    const etiqueta = valor === null ? "—" : formatearRentabilidad(valor);
    return [
      {
        id: afp.id,
        nombre: afp.nombre,
        peso: f.patrimonioComun,
        valor,
        etiqueta,
        color: colorCelda(valor === null ? null : intensidad(valor, UMBRAL_COLOR_AFP[periodo])),
        descripcion: `${afp.nombre}, fondo ${fondo}: ${etiqueta}, patrimonio ${formatearMontoAbreviado(f.patrimonioComun, "CLP")}`,
      },
    ];
  });
}

export interface TramoMezcla {
  id: "nacionalVariable" | "extranjeroVariable" | "nacionalFija" | "extranjeroFija";
  nombre: string;
  valor: number;
  color: string;
}

/** La cartera en cuatro partes: acciones o bonos, en Chile o afuera. */
export function tramosMezcla(c: CarteraFondo): TramoMezcla[] {
  return [
    {
      id: "nacionalVariable",
      nombre: "Acciones en Chile",
      valor: c.nacionalVariable,
      color: "var(--mezcla-acciones)",
    },
    {
      id: "extranjeroVariable",
      nombre: "Acciones afuera",
      valor: c.extranjeroVariable,
      color: "var(--mezcla-fondos)",
    },
    {
      id: "nacionalFija",
      nombre: "Bonos en Chile",
      valor: c.nacionalFija,
      color: "var(--mezcla-bonos)",
    },
    {
      id: "extranjeroFija",
      nombre: "Bonos afuera",
      valor: c.extranjeroFija,
      color: "var(--mezcla-depositos)",
    },
  ];
}
