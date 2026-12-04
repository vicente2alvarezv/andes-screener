import { describe, expect, it } from "vitest";
import {
  calcularCapm,
  cambioUltimaJornada,
  medir,
  optimizar,
  prepararCartera,
  probarUltimoAño,
  sePuedeOptimizar,
  type Objetivo,
  type RetornosSemanales,
} from "@/lib/calculos/analisis-inversiones";
import {
  covarianzasAjustadas,
  menorVarianza,
  peorCaida,
  regresion,
  rendimientoAnual,
  riesgoParejo,
} from "@/lib/calculos/cartera";
import { ubicarEtiquetas } from "@/lib/calculos/etiquetas";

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

describe("otras medidas", () => {
  it("riesgo parejo: sin relación entre ellas, cada una pesa al revés de su volatilidad", () => {
    const pesos = riesgoParejo([
      [4, 0],
      [0, 1],
    ]);
    expect(pesos[0]).toBeCloseTo(1 / 3, 6);
    expect(pesos[1]).toBeCloseTo(2 / 3, 6);
  });

  it("riesgo parejo: con acciones relacionadas, todas aportan la misma cuota", () => {
    const s = [
      [4, 1, 0.5],
      [1, 2, 0.8],
      [0.5, 0.8, 1],
    ];
    const pesos = riesgoParejo(s);
    const aportes = pesos.map((p, i) => p * s[i]!.reduce((t, c, j) => t + c * pesos[j]!, 0));
    expect(aportes[0]).toBeCloseTo(aportes[1]!, 6);
    expect(aportes[1]).toBeCloseTo(aportes[2]!, 6);
  });

  it("mayor caída desde un máximo y rendimiento anual", () => {
    expect(peorCaida([0.1, -0.2, 0.05, -0.1, 0.5])).toBeCloseTo(0.8 * 1.05 * 0.9 - 1, 10);
    expect(peorCaida([0.1, 0.1])).toBe(0);
    expect(rendimientoAnual([...Array(103).fill(0), 0.21])).toBeCloseTo(0.1, 10);
  });
});

describe("portafolio de una persona", () => {
  const n = 130;
  const bolsa = ruido(11, n);
  const dolar = ruido(5, n).map((r) => r / 3);
  const datos: RetornosSemanales = {
    hasta: "2026-11-27",
    dolar,
    mercados: { chile: bolsa, internacional: ruido(23, n) },
    tasas: { chile: 0.05, internacional: 0.04 },
    acciones: {
      "chile:A": bolsa.map((m, i) => m + ruido(31, n)[i]!),
      "chile:B": bolsa.map((m, i) => m + 2 * ruido(37, n)[i]!),
      "chile:C": bolsa.map((m, i) => 2 * m + ruido(41, n)[i]!),
      "chile:IGUAL": bolsa,
      "chile:NUEVA": bolsa.map((m, i) => (i > 120 ? m : null)),
      "chile:JOVEN": bolsa.map((m, i) => (i > 60 ? m : null)),
    },
  };
  const lista = (...claves: string[]) => claves.map((clave) => ({ clave, monto: null }));
  const abc = prepararCartera(lista("chile:A", "chile:B", "chile:C"), datos);

  it("sin montos parte en partes iguales; con montos, según cuánto hay en cada una", () => {
    expect(abc.conMontos).toBe(false);
    expect(abc.actual).toEqual([1 / 3, 1 / 3, 1 / 3]);
    const conMontos = prepararCartera(
      [
        { clave: "chile:A", monto: 300 },
        { clave: "chile:B", monto: 100 },
        { clave: "chile:NUEVA", monto: 50 },
      ],
      datos,
    );
    expect(conMontos.nuevas).toEqual(["chile:NUEVA"]);
    expect(conMontos.actual).toEqual([0.75, 0.25]);
  });

  it("cada objetivo mejora lo que dice mejorar", () => {
    const pesos = (o: Objetivo) => optimizar(abc, o);
    const iguales = medir(abc, abc.actual);
    expect(medir(abc, pesos("propio")).propio).toBeLessThan(iguales.propio);
    expect(medir(abc, pesos("variacion")).variacion).toBeLessThan(iguales.variacion);
    for (const o of ["propio", "variacion", "parejo"] as const) {
      expect(pesos(o).reduce((t, p) => t + p, 0)).toBeCloseTo(1, 6);
    }
  });

  it("no optimiza con una sola acción ni sin un año en común", () => {
    expect(sePuedeOptimizar(abc)).toBe(true);
    expect(sePuedeOptimizar(prepararCartera(lista("chile:A"), datos))).toBe(false);
    expect(sePuedeOptimizar(prepararCartera([], datos))).toBe(false);
  });

  it("la prueba elige con datos anteriores y mide el último año", () => {
    const prueba = probarUltimoAño(abc, "variacion")!;
    expect(prueba.fechas).toHaveLength(53);
    expect(prueba.fechas.at(-1)).toBe("2026-11-27");
    expect(prueba.actual).toHaveLength(53);
    expect(prueba.actual[0]).toBe(0);
    // Con poco más de un año en común no hay con qué probar.
    expect(
      probarUltimoAño(prepararCartera(lista("chile:A", "chile:JOVEN"), datos), "variacion"),
    ).toBeNull();
  });

  it("CAPM: una acción igual a la bolsa tiene beta 1 y alfa 0", () => {
    const [chile, ...otros] = calcularCapm(["chile:IGUAL", "chile:NUEVA"], datos);
    expect(otros).toEqual([]);
    expect(chile!.filas).toHaveLength(1);
    expect(chile!.filas[0]!.beta).toBeCloseTo(1, 8);
    expect(chile!.filas[0]!.diferencia).toBeCloseTo(0, 8);
    expect(chile!.filas[0]!.rindio).toBeCloseTo(chile!.bolsa, 8);
  });
});

describe("cambio de la última jornada", () => {
  it("suma el dólar a las de EE.UU. e ignora las que no tienen monto", () => {
    const cambio = cambioUltimaJornada(
      [
        { monto: 110, variacion: 0.1, enDolares: false },
        { monto: 102, variacion: 0, enDolares: true },
        { monto: null, variacion: 0.5, enDolares: false },
      ],
      0.02,
    )!;
    expect(cambio.total).toBe(212);
    expect(cambio.cambio).toBeCloseTo(12, 8);
  });

  it("si falta un dato no inventa el total", () => {
    expect(cambioUltimaJornada([{ monto: 1, variacion: null, enDolares: false }], 0)).toBeNull();
    expect(cambioUltimaJornada([{ monto: 1, variacion: 0, enDolares: true }], null)).toBeNull();
    expect(cambioUltimaJornada([], 0)).toBeNull();
  });
});

describe("nombres en el gráfico", () => {
  it("no encima textos: usa otro lado o deja el punto sin nombre", () => {
    const en = (x: number, y: number) => ({ x, y, ancho: 40 });
    expect(ubicarEtiquetas([en(50, 50), en(60, 50)], 200)).toEqual(["izquierda", "derecha"]);
    expect(ubicarEtiquetas([en(195, 50)], 200)).toEqual(["izquierda"]);
    expect(ubicarEtiquetas([en(5, 50)], 30)).toEqual([null]);
  });
});
