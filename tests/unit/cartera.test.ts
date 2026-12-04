import { describe, expect, it } from "vitest";
import { analizarInversiones, type RetornosSemanales } from "@/lib/calculos/analisis-inversiones";
import { covarianzasAjustadas, menorVarianza, regresion } from "@/lib/calculos/cartera";

/** Números "al azar" repetibles, con media cercana a 0. */
function ruido(semilla: number, n = 104): number[] {
  let x = semilla;
  return Array.from({ length: n }, () => {
    x = (x * 16807) % 2147483647;
    return (x / 2147483647 - 0.5) * 0.06;
  });
}
const mercado = ruido(11);

describe("modelo de mercado", () => {
  it("recupera la beta y separa el riesgo propio", () => {
    const propio = ruido(77);
    const { betas, r2 } = regresion(
      mercado.map((m, i) => 1.5 * m + propio[i]!),
      [mercado],
    );
    expect(betas[0]).toBeGreaterThan(1.2);
    expect(betas[0]).toBeLessThan(1.8);
    // Varianza del mercado 1,5² contra 1 del ruido: cerca de 69% explicado.
    expect(r2).toBeGreaterThan(0.55);
    expect(r2).toBeLessThan(0.8);
  });

  it("si la acción es el mercado, todo el riesgo es de mercado; un factor repetido no lo altera", () => {
    const { betas, r2 } = regresion(mercado, [mercado, mercado]);
    expect(betas[0]! + betas[1]!).toBeCloseTo(1, 8);
    expect(r2).toBeCloseTo(1, 8);
  });
});

describe("mezcla de menor variación", () => {
  it("con dos acciones sin relación, pesa cada una al revés de su varianza", () => {
    const pesos = menorVarianza(
      [
        [4, 0],
        [0, 1],
      ],
      1,
    );
    expect(pesos[0]).toBeCloseTo(0.2, 4);
    expect(pesos[1]).toBeCloseTo(0.8, 4);
  });

  it("respeta el tope, no usa pesos negativos y suma 100%", () => {
    const series = [1, 2, 3, 4, 5].map((s, i) => ruido(s * 991).map((r) => r * (i + 1)));
    const pesos = menorVarianza(covarianzasAjustadas(series));
    expect(pesos.reduce((s, p) => s + p, 0)).toBeCloseTo(1, 6);
    expect(Math.min(...pesos)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...pesos)).toBeLessThanOrEqual(0.4 + 1e-9);
    expect(pesos[0]).toBeGreaterThan(pesos[4]!);
  });
});

describe("análisis de la lista de una persona", () => {
  const datos: RetornosSemanales = {
    hasta: "2026-11-27",
    dolar: ruido(5).map((r) => r / 3),
    mercados: { chile: mercado, internacional: ruido(23) },
    acciones: {
      "chile:A": mercado.map((m, i) => m + ruido(31)[i]!),
      "chile:B": mercado.map((m, i) => m + ruido(37)[i]!),
      "internacional:NUEVA": mercado.map((m, i) => (i > 100 ? m : null)),
    },
  };
  const p = (clave: string, monto: number | null = null) => ({ clave, monto });

  it("mezclar baja el riesgo propio y la mezcla elegida no se mueve más que las otras", () => {
    const { mezclas, porSeparado, nuevas } = analizarInversiones(
      [p("chile:A", 300), p("chile:B", 100), p("internacional:NUEVA", 50)],
      datos,
    );
    expect(nuevas).toEqual(["internacional:NUEVA"]);
    expect(mezclas!.iguales.propio).toBeLessThan(porSeparado!.propio);
    expect(mezclas!.iguales.volatilidad).toBeLessThan(porSeparado!.volatilidad);
    expect(mezclas!.iguales.quitado).toBeGreaterThan(0.1);
    // Los montos de acciones sin historia no cuentan en los pesos.
    expect(mezclas!.actual!.pesos).toEqual([0.75, 0.25]);
  });

  it("sin montos no hay mezcla propia, y con una sola acción no hay mezclas", () => {
    expect(analizarInversiones([p("chile:A"), p("chile:B")], datos).mezclas!.actual).toBeNull();
    const una = analizarInversiones([p("chile:A")], datos);
    expect(una.mezclas).toBeNull();
    expect(una.acciones).toHaveLength(1);
  });

  it("una lista vacía o solo con acciones nuevas no inventa resultados", () => {
    expect(analizarInversiones([], datos).acciones).toEqual([]);
    expect(analizarInversiones([p("internacional:NUEVA")], datos).acciones).toEqual([]);
  });
});
