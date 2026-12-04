import { UMBRAL_COLOR_PCT, UMBRAL_COLOR_SIGMA, type ModoColor } from "@/config/heatmap";
import type { SeccionId } from "@/config/mercados";
import { PERIODOS, type Periodo } from "@/config/periodos";
import { TEXTOS_RELIEVE } from "@/config/relieve";
import type { Pieza } from "@/lib/datos/relieve";
import { formatearSigma, formatearVariacion } from "@/lib/format";

/** Un bloque listo para dibujar, sin nada que el motor 3D tenga que calcular o formatear. */
export interface PiezaEscena {
  id: string;
  nombre: string;
  breve: string | null;
  grupo: string;
  peso: number;
  /** Cambio dividido por el umbral de color del periodo: ±1 es el tono pleno. */
  proporcion: number | null;
  /** El cambio ya escrito: "+1,24%", "+1,8σ" o "—". */
  cambio: string;
}

/** Todo lo que el plato muestra en un momento. Si algo cambia, el motor anima hasta el nuevo estado. */
export interface Escena {
  seccion: SeccionId;
  piezas: PiezaEscena[];
  /** Sector elegido, o `null` con el mercado completo. */
  grupo: string | null;
  plano: boolean;
  verPieza: string;
  /** Cambio que anuncia el titular, dividido por el umbral del periodo: da color al anillo de luz. */
  animo: number | null;
}

interface Vista {
  seccion: SeccionId;
  periodo: Periodo;
  modo: ModoColor;
  grupo: string | null;
  plano: boolean;
  /** Cambio del índice en el periodo. Con un sector elegido manda el del sector. */
  indice?: number | null;
}

export function armarEscena(piezas: readonly Pieza[], vista: Vista): Escena {
  const p = PERIODOS.indexOf(vista.periodo);
  const enSigma = vista.modo === "sigma";
  const umbral = enSigma ? UMBRAL_COLOR_SIGMA : UMBRAL_COLOR_PCT[vista.periodo];
  const formatear = enSigma ? formatearSigma : formatearVariacion;
  const titular = vista.grupo
    ? cambioDeGrupo(
        piezas.filter((x) => x.grupo === vista.grupo),
        vista.periodo,
      )
    : (vista.indice ?? null);
  return {
    animo: titular === null ? null : titular / UMBRAL_COLOR_PCT[vista.periodo],
    seccion: vista.seccion,
    grupo: vista.grupo,
    plano: vista.plano,
    verPieza: TEXTOS_RELIEVE[vista.seccion].verPieza,
    piezas: piezas.flatMap(({ id, nombre, breve, grupo, peso, variacion, sorpresa }) => {
      if (peso === null || peso <= 0) return [];
      const valor = (enSigma ? sorpresa : variacion)[p] ?? null;
      return {
        id,
        nombre,
        breve,
        grupo,
        peso,
        proporcion: valor === null ? null : valor / umbral,
        cambio: valor === null ? "—" : formatear(valor),
      };
    }),
  };
}

/** Cambio de un grupo en el periodo: promedio según el tamaño de cada pieza, o `null` sin datos. */
export function cambioDeGrupo(piezas: readonly Pieza[], periodo: Periodo): number | null {
  const p = PERIODOS.indexOf(periodo);
  let suma = 0;
  let total = 0;
  for (const { peso, variacion } of piezas) {
    const valor = variacion[p] ?? null;
    if (peso === null || valor === null) continue;
    suma += peso * valor;
    total += peso;
  }
  return total > 0 ? suma / total : null;
}

/** Los grupos presentes, del más grande al más chico, cada uno con sus piezas. */
export function agrupar(piezas: readonly Pieza[]): { nombre: string; piezas: Pieza[] }[] {
  const grupos = new Map<string, Pieza[]>();
  for (const pieza of piezas) {
    if (pieza.peso === null) continue;
    const grupo = grupos.get(pieza.grupo);
    if (grupo) grupo.push(pieza);
    else grupos.set(pieza.grupo, [pieza]);
  }
  const tamano = (lista: readonly Pieza[]) => lista.reduce((s, p) => s + (p.peso ?? 0), 0);
  return [...grupos]
    .map(([nombre, lista]) => ({ nombre, piezas: lista }))
    .sort((a, b) => tamano(b.piezas) - tamano(a.piezas));
}
