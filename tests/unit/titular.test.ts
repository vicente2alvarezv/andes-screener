import { describe, expect, it } from "vitest";
import { armarTitular, contarAmplitud, cuandoFue } from "@/lib/calculos/titular";

describe("cuándo fue el movimiento", () => {
  it("en 1D depende de la última sesión, no del reloj", () => {
    expect(cuandoFue("1D", "2026-12-03", "2026-12-03")).toBe("hoy");
    // Pasada la medianoche, el último cierre es el de ayer.
    expect(cuandoFue("1D", "2026-12-03", "2026-12-04")).toBe("ayer");
    // Domingo: el último cierre fue el viernes.
    expect(cuandoFue("1D", "2026-12-04", "2026-12-06")).toBe("el viernes");
    expect(cuandoFue("1D", "2026-11-25", "2026-12-04")).toBe("el 25 nov");
  });

  it("en los demás periodos dice el periodo", () => {
    expect(cuandoFue("1M", "2026-12-03", "2026-12-04")).toBe("en un mes");
    expect(cuandoFue("YTD", "2026-12-03", "2026-12-04")).toBe("este año");
  });
});

describe("titular del mercado", () => {
  const base = { periodo: "1D", fechaSesion: "2026-12-03", hoy: "2026-12-03" } as const;

  it("habla en presente con la bolsa abierta y en pasado cuando cerró", () => {
    expect(armarTitular({ ...base, variacion: 0.0091, abierta: true })).toEqual({
      verbo: "sube",
      cifra: "0,91%",
      cuando: "hoy",
      direccion: 1,
    });
    expect(
      armarTitular({ ...base, variacion: -0.0177, hoy: "2026-12-04", abierta: false }),
    ).toEqual({ verbo: "bajó", cifra: "1,77%", cuando: "ayer", direccion: -1 });
  });

  it("no inventa dirección si en pantalla se vería 0,00%", () => {
    expect(armarTitular({ ...base, variacion: 0.00001, abierta: false })).toMatchObject({
      verbo: "cerró sin cambios",
      cifra: null,
      direccion: 0,
    });
  });

  it("acorta los decimales de los movimientos grandes", () => {
    const anual = armarTitular({ ...base, periodo: "1A", variacion: 0.3456, abierta: false });
    expect(anual).toMatchObject({ verbo: "subió", cifra: "34,6%", cuando: "en un año" });
  });
});

describe("amplitud del mercado", () => {
  it("cuenta con los decimales visibles e ignora las acciones sin dato", () => {
    expect(contarAmplitud([0.01, 0.00004, -0.02, null, 0, 0.03])).toEqual({
      suben: 2,
      bajan: 1,
      iguales: 2,
    });
  });
});
