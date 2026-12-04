/**
 * Riesgo de una cartera con el modelo de mercado (CAPM): r = α + β·r_mercado + ε. La parte que explica
 * el mercado es el riesgo sistemático; el resto (ε) es el riesgo propio o idiosincrático, el que se
 * compensa al juntar acciones distintas. Solo describe el pasado: no proyecta rentabilidades.
 */

const media = (v: readonly number[]) => v.reduce((s, x) => s + x, 0) / v.length;

function covarianza(a: readonly number[], b: readonly number[]): number {
  const ma = media(a);
  const mb = media(b);
  return a.reduce((s, x, i) => s + (x - ma) * (b[i]! - mb), 0) / (a.length - 1);
}

export const SEMANAS_POR_AÑO = 52;

/** Volatilidad anual (fracción) de una serie de retornos semanales. */
export const volatilidadAnual = (retornos: readonly number[]) =>
  Math.sqrt(covarianza(retornos, retornos) * SEMANAS_POR_AÑO);

/** Rendimiento anual compuesto de una serie de retornos semanales. */
export const rendimientoAnual = (retornos: readonly number[]) =>
  retornos.reduce((valor, r) => valor * (1 + r), 1) ** (SEMANAS_POR_AÑO / retornos.length) - 1;

/** Mayor baja desde un máximo (negativa, o 0 si nunca bajó). */
export function peorCaida(retornos: readonly number[]): number {
  let valor = 1;
  let maximo = 1;
  let peor = 0;
  for (const r of retornos) {
    valor *= 1 + r;
    maximo = Math.max(maximo, valor);
    peor = Math.min(peor, valor / maximo - 1);
  }
  return peor;
}

/** Resuelve A·x = b por eliminación de Gauss. Un factor redundante queda con coeficiente 0. */
function resolver(a: readonly (readonly number[])[], b: readonly number[]): number[] {
  const n = b.length;
  const m = a.map((fila, i) => [...fila, b[i]!]);
  for (let i = 0; i < n; i++) {
    // Las covarianzas no necesitan pivoteo: si la diagonal queda en 0, toda su fila también.
    if (m[i]![i]! <= a[i]![i]! * 1e-9) {
      m[i] = m[i]!.map((_, j) => (j === i ? 1 : 0));
      continue;
    }
    for (let f = 0; f < n; f++) {
      if (f === i) continue;
      const k = m[f]![i]! / m[i]![i]!;
      m[f] = m[f]!.map((v, j) => v - k * m[i]![j]!);
    }
  }
  return m.map((fila, i) => fila[n]! / fila[i]!);
}

/** Regresión lineal de `y` contra uno o más factores. `r2` = parte del movimiento que explican. */
export function regresion(
  y: readonly number[],
  factores: readonly (readonly number[])[],
): { betas: number[]; r2: number } {
  const conY = factores.map((f) => covarianza(f, y));
  const betas = resolver(
    factores.map((f) => factores.map((g) => covarianza(f, g))),
    conY,
  );
  const varianza = covarianza(y, y);
  const explicada = betas.reduce((s, b, i) => s + b * conY[i]!, 0);
  return { betas, r2: varianza > 0 ? Math.min(1, Math.max(0, explicada / varianza)) : 0 };
}

/** Lo que los factores no explican, semana a semana: el riesgo propio. */
export function residuos(y: readonly number[], factores: readonly (readonly number[])[]): number[] {
  const { betas } = regresion(y, factores);
  return y.map((v, k) => v - betas.reduce((s, b, i) => s + b * factores[i]![k]!, 0));
}

/**
 * Covarianzas con el ajuste de Ledoit-Wolf: mezcla la matriz medida con una neutra para que el
 * optimizador no se apoye en coincidencias del periodo. `series[i]` son los retornos de la acción i.
 */
export function covarianzasAjustadas(series: readonly (readonly number[])[]): number[][] {
  const n = series.length;
  const t = series[0]!.length;
  const centradas = series.map((s) => {
    const m = media(s);
    return s.map((v) => v - m);
  });
  const s = centradas.map((a) => centradas.map((b) => a.reduce((x, v, k) => x + v * b[k]!, 0) / t));
  const varianzaMedia = media(s.map((fila, i) => fila[i]!));
  const neutra = (i: number, j: number) => (i === j ? varianzaMedia : 0);
  let distancia = 0;
  let ruido = 0;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const sij = s[i]![j]!;
      distancia += (sij - neutra(i, j)) ** 2;
      for (let k = 0; k < t; k++) ruido += (centradas[i]![k]! * centradas[j]![k]! - sij) ** 2;
    }
  }
  const ajuste = distancia > 0 ? Math.min(1, ruido / (t * t) / distancia) : 0;
  return s.map((fila, i) => fila.map((v, j) => (1 - ajuste) * v + ajuste * neutra(i, j)));
}

/** Pesos más cercanos a `v` que suman 1, sin negativos y sin pasar de `tope`. */
function proyectar(v: readonly number[], tope: number): number[] {
  let bajo = Math.min(...v) - 1;
  let alto = Math.max(...v);
  const recortar = (corte: number) => v.map((x) => Math.min(tope, Math.max(0, x - corte)));
  for (let i = 0; i < 60; i++) {
    const medio = (bajo + alto) / 2;
    if (recortar(medio).reduce((s, x) => s + x, 0) > 1) bajo = medio;
    else alto = medio;
  }
  return recortar((bajo + alto) / 2);
}

/** Máximo por acción en la mezcla de menor riesgo: sin tope, todo terminaría en una o dos. */
export const topePorAccion = (cantidad: number) => Math.min(1, Math.max(0.4, 1.4 / cantidad));

/** Mezcla con menos variación: gradiente proyectado sobre los pesos posibles. */
export function menorVarianza(
  covarianzas: readonly (readonly number[])[],
  tope = topePorAccion(covarianzas.length),
): number[] {
  const n = covarianzas.length;
  // La mayor suma de una fila acota al mayor autovalor: con ese paso, cada iteración mejora.
  const paso = 1 / Math.max(...covarianzas.map((f) => f.reduce((s, v) => s + Math.abs(v), 0)));
  let pesos = Array.from({ length: n }, () => 1 / n);
  for (let i = 0; i < 3000; i++) {
    const siguiente = proyectar(
      pesos.map((p, a) => p - paso * covarianzas[a]!.reduce((s, c, b) => s + c * pesos[b]!, 0)),
      tope,
    );
    const cambio = Math.max(...siguiente.map((p, a) => Math.abs(p - pesos[a]!)));
    pesos = siguiente;
    if (cambio < 1e-7) break;
  }
  return pesos;
}

/** Mezcla en que cada acción aporta la misma cuota de riesgo. */
export function riesgoParejo(covarianzas: readonly (readonly number[])[]): number[] {
  const n = covarianzas.length;
  const pesos = covarianzas.map((f, i) => 1 / Math.sqrt(f[i]! * n));
  for (let vuelta = 0; vuelta < 500; vuelta++) {
    let cambio = 0;
    for (let i = 0; i < n; i++) {
      const propia = covarianzas[i]![i]!;
      const resto = covarianzas[i]!.reduce((s, c, j) => (j === i ? s : s + c * pesos[j]!), 0);
      const nuevo = (-resto + Math.sqrt(resto ** 2 + (4 * propia) / n)) / (2 * propia);
      cambio = Math.max(cambio, Math.abs(nuevo / pesos[i]! - 1));
      pesos[i] = nuevo;
    }
    if (cambio < 1e-8) break;
  }
  const total = pesos.reduce((s, p) => s + p, 0);
  return pesos.map((p) => p / total);
}

/** Retornos de la mezcla, manteniendo los mismos pesos semana a semana. */
export const retornosMezcla = (
  series: readonly (readonly number[])[],
  pesos: readonly number[],
): number[] => series[0]!.map((_, k) => series.reduce((s, r, i) => s + pesos[i]! * r[k]!, 0));
