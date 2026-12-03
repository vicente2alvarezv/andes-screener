import { describe, expect, it } from "vitest";
import { convertirSerie, factorConversion, type TiposDeCambio } from "@/lib/calculos/monedas";
import { alinearSeries, diasHabilesEntre, valorAsOf } from "@/lib/calculos/retornos";
import { calcularVariacion } from "@/lib/calculos/variaciones";
import { serie } from "./helpers/series";

// 2026-11-02 es lunes.
const tipos: TiposDeCambio = {
  clpPorUsd: [
    { fecha: "2026-11-02", valor: 950 },
    { fecha: "2026-11-03", valor: 1000 },
  ],
  clpPorUf: [
    { fecha: "2026-11-02", valor: 40_000 },
    { fecha: "2026-11-03", valor: 40_000 },
  ],
};

describe("cruce as-of", () => {
  const serieUsd = [
    { fecha: "2026-11-02", valor: 950 },
    { fecha: "2026-11-06", valor: 990 },
  ];

  it("usa el último valor anterior y nunca interpola", () => {
    expect(valorAsOf(serieUsd, "2026-11-04", 3)).toBe(950);
  });

  it("descarta valores más antiguos que el máximo permitido", () => {
    expect(valorAsOf(serieUsd, "2026-11-05", 2)).toBeNull();
    expect(valorAsOf(serieUsd, "2026-10-30", 3)).toBeNull();
  });

  it("cuenta días hábiles, no corridos", () => {
    expect(diasHabilesEntre("2026-11-06", "2026-11-09")).toBe(1);
    expect(alinearSeries(["2026-11-09", "2026-11-12"], serieUsd, 3)).toEqual([990, null]);
  });
});

describe("conversiones de moneda", () => {
  it("acción chilena en USD y en UF", () => {
    expect(factorConversion("CLP", "USD", "2026-11-03", tipos)).toBeCloseTo(1 / 1000, 12);
    expect(factorConversion("CLP", "UF", "2026-11-03", tipos)).toBeCloseTo(1 / 40_000, 12);
  });

  it("acción de EE.UU. en CLP y en UF", () => {
    expect(factorConversion("USD", "CLP", "2026-11-03", tipos)).toBe(1000);
    expect(factorConversion("USD", "UF", "2026-11-03", tipos)).toBeCloseTo(1000 / 40_000, 12);
  });

  it("ida y vuelta CLP → USD → CLP es la identidad", () => {
    const original = serie("2026-11-02", [10_000, 10_500]);
    const enUsd = convertirSerie(original, "CLP", "USD", tipos);
    const deVuelta = convertirSerie(enUsd, "USD", "CLP", tipos);
    deVuelta.forEach((s, i) => expect(s.cierreAjustado).toBeCloseTo(original[i]!.cierreAjustado));
  });

  it("la variación en otra moneda incluye el movimiento del tipo de cambio", () => {
    // La acción en pesos no se movió, pero el dólar subió de 950 a 1.000.
    const original = serie("2026-11-02", [10_000, 10_000]);
    const r = calcularVariacion(convertirSerie(original, "CLP", "USD", tipos), "1D");
    expect(r.ok && r.variacion).toBeCloseTo(950 / 1000 - 1, 12);
  });

  it("en su moneda nativa el resultado es idéntico al cálculo sin lente", () => {
    const original = serie("2026-11-02", [10_000, 10_400]);
    expect(calcularVariacion(convertirSerie(original, "CLP", "CLP", tipos), "1D")).toEqual(
      calcularVariacion(original, "1D"),
    );
  });

  it("las sesiones sin tipo de cambio válido quedan fuera", () => {
    const original = serie("2026-10-26", Array<number>(8).fill(10_000));
    const convertida = convertirSerie(original, "CLP", "USD", tipos);
    expect(convertida.map((s) => s.fecha)).toEqual(["2026-11-02", "2026-11-03", "2026-11-04"]);
  });
});
