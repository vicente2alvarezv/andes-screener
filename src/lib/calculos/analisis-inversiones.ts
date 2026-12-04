import type { MercadoId } from "@/config/mercados";
import {
  correlacion,
  covarianzasAjustadas,
  menorVarianza,
  regresion,
  retornosMezcla,
  volatilidadAnual,
} from "./cartera";

/** Retornos semanales de las acciones de los dos mercados, cada una en su moneda. */
export interface RetornosSemanales {
  /** Último viernes incluido (AAAA-MM-DD). */
  hasta: string;
  /** Variación del dólar en pesos. */
  dolar: (number | null)[];
  mercados: Record<MercadoId, (number | null)[]>;
  /** `null` = esa semana no hubo transacciones o la acción aún no existía. */
  acciones: Record<string, (number | null)[]>;
}

/** Menos de un año de datos no alcanza para medir riesgo. */
export const MINIMO_SEMANAS = 52;

export interface RiesgoAccion {
  clave: string;
  /** Cuánto suele moverse por cada 1% que se mueve su mercado. */
  beta: number;
  volatilidad: number;
  /** Parte del riesgo que es propio de la empresa (0 a 1). */
  propio: number;
}

export interface Mezcla {
  /** Peso de cada acción, en el orden de `AnalisisInversiones.acciones`. */
  pesos: number[];
  volatilidad: number;
  propio: number;
  peorSemana: number;
  /** Parte del riesgo propio de las empresas que desaparece frente a tener una sola (0 a 1). */
  quitado: number;
}

export interface AnalisisInversiones {
  semanas: number;
  acciones: RiesgoAccion[];
  /** Con muy poca historia para entrar al cálculo. */
  nuevas: string[];
  /** `null` con menos de dos acciones. */
  mezclas: {
    /** Según los montos de la persona; `null` si no los ingresó. */
    actual: Mezcla | null;
    iguales: Mezcla;
    menorRiesgo: Mezcla;
  } | null;
  /** Promedio de tener cada acción por separado, para ver cuánto ayuda mezclar. */
  porSeparado: { volatilidad: number; propio: number } | null;
  /** Las dos que más se mueven juntas. */
  masParecidas: { claves: [string, string]; correlacion: number } | null;
}

export interface Posicion {
  clave: string;
  monto: number | null;
}

const mercadoDe = (clave: string): MercadoId =>
  clave.startsWith("chile:") ? "chile" : "internacional";

/** Analiza la lista de una persona. Corre en su navegador: la lista no sale del dispositivo. */
export function analizarInversiones(
  posiciones: readonly Posicion[],
  datos: RetornosSemanales,
): AnalisisInversiones {
  const validas = posiciones.filter(({ clave }) => {
    const r = datos.acciones[clave];
    return r !== undefined && r.filter((x) => x !== null).length >= MINIMO_SEMANAS;
  });
  const nuevas = posiciones.filter((p) => !validas.includes(p)).map((p) => p.clave);

  // Semanas con dato de todo lo que se compara.
  const columnas = [
    datos.dolar,
    datos.mercados.chile,
    datos.mercados.internacional,
    ...validas.map((p) => datos.acciones[p.clave]!),
  ];
  const semanas = datos.dolar.map((_, k) => k).filter((k) => columnas.every((c) => c[k] != null));
  const base: AnalisisInversiones = {
    semanas: semanas.length,
    acciones: [],
    nuevas,
    mezclas: null,
    porSeparado: null,
    masParecidas: null,
  };
  if (validas.length === 0 || semanas.length < MINIMO_SEMANAS) return base;

  const [dolar, chile, usa, ...propias] = columnas.map((c) => semanas.map((k) => c[k]!));
  const mercados = { chile: chile!, internacional: usa! };
  // β se mide en la moneda de cada acción; la mezcla, en pesos.
  const acciones = validas.map(({ clave }, i): RiesgoAccion => {
    const { betas, r2 } = regresion(propias[i]!, [mercados[mercadoDe(clave)]]);
    return { clave, beta: betas[0]!, volatilidad: volatilidadAnual(propias[i]!), propio: 1 - r2 };
  });
  if (validas.length < 2) return { ...base, acciones };

  const enPesos = validas.map(({ clave }, i) =>
    mercadoDe(clave) === "chile"
      ? propias[i]!
      : propias[i]!.map((r, k) => (1 + r) * (1 + dolar![k]!) - 1),
  );
  const factores = [chile!, usa!, dolar!];
  const medir = (pesos: number[]) => {
    const retornos = retornosMezcla(enPesos, pesos);
    return {
      pesos,
      volatilidad: volatilidadAnual(retornos),
      propio: 1 - regresion(retornos, factores).r2,
      peorSemana: Math.min(...retornos),
    };
  };

  /** Volatilidad que no explican las bolsas ni el dólar. */
  const volatilidadPropia = (m: { volatilidad: number; propio: number }) =>
    m.volatilidad * Math.sqrt(m.propio);
  const total = validas.reduce((s, p) => s + (p.monto ?? 0), 0);
  const solas = validas.map((_, i) => medir(validas.map((__, j) => (i === j ? 1 : 0))));
  const promedio = (f: (m: (typeof solas)[number]) => number) =>
    solas.reduce((s, m) => s + f(m), 0) / solas.length;
  const propiaSola = promedio(volatilidadPropia);
  const mezclar = (pesos: number[]): Mezcla => {
    const m = medir(pesos);
    return { ...m, quitado: Math.max(0, 1 - volatilidadPropia(m) / propiaSola) };
  };
  const pares = validas.flatMap((a, i) =>
    validas.slice(i + 1).map((b, j) => ({
      claves: [a.clave, b.clave] as [string, string],
      correlacion: correlacion(enPesos[i]!, enPesos[i + 1 + j]!),
    })),
  );
  return {
    ...base,
    acciones,
    mezclas: {
      actual: total > 0 ? mezclar(validas.map((p) => (p.monto ?? 0) / total)) : null,
      iguales: mezclar(validas.map(() => 1 / validas.length)),
      menorRiesgo: mezclar(menorVarianza(covarianzasAjustadas(enPesos))),
    },
    porSeparado: { volatilidad: promedio((m) => m.volatilidad), propio: promedio((m) => m.propio) },
    masParecidas: pares.sort((a, b) => b.correlacion - a.correlacion)[0] ?? null,
  };
}
