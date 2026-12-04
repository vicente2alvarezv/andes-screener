import type { MercadoId } from "@/config/mercados";
import {
  covarianzasAjustadas,
  menorVarianza,
  peorCaida,
  regresion,
  rendimientoAnual,
  residuos,
  retornosMezcla,
  riesgoParejo,
  SEMANAS_POR_AÑO,
  volatilidadAnual,
} from "./cartera";

/** Retornos semanales de las acciones de los dos mercados, cada una en su moneda. */
export interface RetornosSemanales {
  /** Último viernes incluido (AAAA-MM-DD). */
  hasta: string;
  /** Variación del dólar en pesos. */
  dolar: (number | null)[];
  mercados: Record<MercadoId, (number | null)[]>;
  /** Tasa anual sin riesgo, promedio del periodo. */
  tasas: Record<MercadoId, number>;
  /** `null` = esa semana no hubo transacciones o la acción aún no existía. */
  acciones: Record<string, (number | null)[]>;
}

/** Menos de un año de datos no alcanza para medir riesgo. */
export const MINIMO_SEMANAS = SEMANAS_POR_AÑO;

export interface Posicion {
  clave: string;
  monto: number | null;
}

const mercadoDe = (clave: string): MercadoId =>
  clave.startsWith("chile:") ? "chile" : "internacional";

/** Fecha del viernes de la semana `k` de una serie con `total` semanas. */
const fechaDeSemana = (hasta: string, total: number, k: number) =>
  new Date(Date.parse(`${hasta}T00:00:00Z`) - (total - 1 - k) * 7 * 86_400_000)
    .toISOString()
    .slice(0, 10);

const tieneHistoria = (clave: string, datos: RetornosSemanales) =>
  (datos.acciones[clave]?.filter((r) => r !== null).length ?? 0) >= MINIMO_SEMANAS;

/** El portafolio listo para calcular: todo en pesos y solo semanas con dato de todas sus acciones. */
export interface Cartera {
  claves: string[];
  /** Con muy poca historia para entrar al cálculo. */
  nuevas: string[];
  fechas: string[];
  /** `retornos[i][k]`: acción i, semana k. */
  retornos: number[][];
  /** Bolsa chilena, bolsa de EE.UU. y dólar. */
  factores: number[][];
  /** Pesos según los montos; partes iguales si no hay ninguno. */
  actual: number[];
  conMontos: boolean;
}

export function prepararCartera(
  posiciones: readonly Posicion[],
  datos: RetornosSemanales,
): Cartera {
  const validas = posiciones.filter((p) => tieneHistoria(p.clave, datos));
  const columnas = [
    datos.mercados.chile,
    datos.mercados.internacional,
    datos.dolar,
    ...validas.map((p) => datos.acciones[p.clave]!),
  ];
  const semanas = datos.dolar.map((_, k) => k).filter((k) => columnas.every((c) => c[k] != null));
  const completas = columnas.map((c) => semanas.map((k) => c[k]!));
  const dolar = completas[2]!;
  const total = validas.reduce((s, p) => s + (p.monto ?? 0), 0);
  return {
    claves: validas.map((p) => p.clave),
    nuevas: posiciones.filter((p) => !validas.includes(p)).map((p) => p.clave),
    fechas: semanas.map((k) => fechaDeSemana(datos.hasta, datos.dolar.length, k)),
    retornos: completas
      .slice(3)
      .map((serie, i) =>
        mercadoDe(validas[i]!.clave) === "chile"
          ? serie
          : serie.map((r, k) => (1 + r) * (1 + dolar[k]!) - 1),
      ),
    factores: completas.slice(0, 3),
    actual: validas.map((p) => (total > 0 ? (p.monto ?? 0) / total : 1 / validas.length)),
    conMontos: total > 0,
  };
}

/** ¿Alcanza para optimizar? Dos acciones y un año de historia en común. */
export const sePuedeOptimizar = (c: Cartera) =>
  c.claves.length >= 2 && c.fechas.length >= MINIMO_SEMANAS;

/** `propio`: menos riesgo idiosincrático · `variacion`: mínima varianza · `parejo`: igual aporte. */
export type Objetivo = "propio" | "variacion" | "parejo";

/** Pesos que cumplen el objetivo, usando solo las primeras `semanas` semanas. */
export function optimizar(c: Cartera, objetivo: Objetivo, semanas = c.fechas.length): number[] {
  const retornos = c.retornos.map((r) => r.slice(0, semanas));
  if (objetivo === "parejo") return riesgoParejo(covarianzasAjustadas(retornos));
  if (objetivo === "variacion") return menorVarianza(covarianzasAjustadas(retornos));
  const factores = c.factores.map((f) => f.slice(0, semanas));
  return menorVarianza(covarianzasAjustadas(retornos.map((r) => residuos(r, factores))));
}

export interface Medidas {
  /** Volatilidad anual. */
  variacion: number;
  /** La parte de esa volatilidad que no explican las bolsas ni el dólar. */
  propio: number;
  peorSemana: number;
  /** Mayor baja desde un máximo. */
  peorCaida: number;
}

export function medir(c: Cartera, pesos: readonly number[], desde = 0): Medidas {
  const retornos = retornosMezcla(c.retornos, pesos);
  const tramo = retornos.slice(desde);
  const { r2 } = regresion(retornos, c.factores);
  const variacion = volatilidadAnual(tramo);
  return {
    variacion,
    propio: variacion * Math.sqrt(1 - r2),
    peorSemana: Math.min(...tramo),
    peorCaida: peorCaida(tramo),
  };
}

export interface Prueba {
  /** La primera es la partida (0%). */
  fechas: string[];
  actual: number[];
  optimizado: number[];
  medidas: { actual: Medidas; optimizado: Medidas };
}

/**
 * Prueba con datos que el optimizador no vio: elige los pesos con la historia hasta hace un año y
 * mira cómo le fue después. `null` si no hay dos años en común.
 */
export function probarUltimoAño(c: Cartera, objetivo: Objetivo): Prueba | null {
  const corte = c.fechas.length - SEMANAS_POR_AÑO;
  if (corte < MINIMO_SEMANAS) return null;
  const pesos = optimizar(c, objetivo, corte);
  const acumular = (p: readonly number[]) => {
    let valor = 1;
    const tramo = retornosMezcla(c.retornos, p).slice(corte);
    return [0, ...tramo.map((r) => (valor *= 1 + r) - 1)];
  };
  return {
    fechas: c.fechas.slice(corte - 1),
    actual: acumular(c.actual),
    optimizado: acumular(pesos),
    medidas: { actual: medir(c, c.actual, corte), optimizado: medir(c, pesos, corte) },
  };
}

export interface FilaCapm {
  clave: string;
  /** Cuánto suele moverse por cada 1% que se mueve su bolsa. */
  beta: number;
  /** Lo que rindió al año, con dividendos y en su moneda. */
  rindio: number;
  /** Lo que correspondía a su beta en el mismo periodo: tasa + β × (bolsa − tasa). */
  segunCapm: number;
  /** Alfa de Jensen. */
  diferencia: number;
}

export interface Capm {
  mercado: MercadoId;
  tasa: number;
  /** Lo que rindió la bolsa al año en el periodo completo. */
  bolsa: number;
  filas: FilaCapm[];
}

/** Compara cada acción con la línea del mercado. Mira lo que ya pasó: no proyecta retornos. */
export function calcularCapm(claves: readonly string[], datos: RetornosSemanales): Capm[] {
  return (["chile", "internacional"] as const).flatMap((mercado) => {
    const bolsa = datos.mercados[mercado];
    const tasa = datos.tasas[mercado];
    const filas = claves
      .filter((c) => mercadoDe(c) === mercado && tieneHistoria(c, datos))
      .map((clave): FilaCapm => {
        const accion = datos.acciones[clave]!;
        const semanas = accion
          .map((_, k) => k)
          .filter((k) => accion[k] != null && bolsa[k] != null);
        const propia = semanas.map((k) => accion[k]!);
        const suBolsa = semanas.map((k) => bolsa[k]!);
        const beta = regresion(propia, [suBolsa]).betas[0]!;
        const rindio = rendimientoAnual(propia);
        const segunCapm = tasa + beta * (rendimientoAnual(suBolsa) - tasa);
        return { clave, beta, rindio, segunCapm, diferencia: rindio - segunCapm };
      });
    if (filas.length === 0) return [];
    return { mercado, tasa, bolsa: rendimientoAnual(bolsa.filter((r) => r !== null)), filas };
  });
}

/**
 * Cuánto cambió el portafolio en la última jornada, en pesos. Las acciones de EE.UU. suman lo que se
 * movió el dólar. `null` si falta algún dato de una acción con monto.
 */
export function cambioUltimaJornada(
  posiciones: readonly { monto: number | null; variacion: number | null; enDolares: boolean }[],
  dolar: number | null,
): { total: number; cambio: number; variacion: number } | null {
  const conMonto = posiciones.filter((p) => p.monto !== null);
  const total = conMonto.reduce((s, p) => s + p.monto!, 0);
  let antes = 0;
  for (const { monto, variacion, enDolares } of conMonto) {
    if (variacion === null || (enDolares && dolar === null)) return null;
    antes += monto! / ((1 + variacion) * (enDolares ? 1 + dolar! : 1));
  }
  return total > 0 ? { total, cambio: total - antes, variacion: total / antes - 1 } : null;
}
