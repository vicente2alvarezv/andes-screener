import { describe, expect, it } from "vitest";
import {
  formatearFecha,
  formatearFechaHora,
  formatearHora,
  formatearMontoAbreviado,
  formatearPrecio,
  formatearSigma,
  formatearVariacion,
  formatearVolumen,
} from "@/lib/format";

describe("formatearPrecio", () => {
  it("pesos con punto de miles y coma decimal", () => {
    expect(formatearPrecio(12_450.5, "CLP")).toBe("$12.450,50");
    expect(formatearPrecio(1_245, "CLP")).toBe("$1.245,00");
  });

  it("dólares con prefijo US$", () => {
    expect(formatearPrecio(189.42, "USD")).toBe("US$ 189,42");
  });
});

describe("formatearVariacion", () => {
  it("siempre con signo y dos decimales, con signo menos tipográfico", () => {
    expect(formatearVariacion(0.0124)).toBe("+1,24%");
    expect(formatearVariacion(-0.0087)).toBe("−0,87%");
  });

  it("un cero redondeado no lleva signo", () => {
    expect(formatearVariacion(0)).toBe("0,00%");
    expect(formatearVariacion(-0.00001)).toBe("0,00%");
  });
});

describe("formatearSigma", () => {
  it("una decimal y signo", () => {
    expect(formatearSigma(1.84)).toBe("+1,8σ");
    expect(formatearSigma(-2.26)).toBe("−2,3σ");
  });
});

describe("formatearMontoAbreviado", () => {
  it("billón es un millón de millones", () => {
    expect(formatearMontoAbreviado(8.3e12, "CLP")).toBe("$8,3 billones");
    expect(formatearMontoAbreviado(1e12, "CLP")).toBe("$1 billón");
    expect(formatearMontoAbreviado(2.9e12, "USD")).toBe("US$ 2,9 billones");
  });

  it("mil millones y millones", () => {
    expect(formatearMontoAbreviado(450e9, "CLP")).toBe("$450 mil millones");
    expect(formatearMontoAbreviado(45.25e9, "USD")).toBe("US$ 45,3 mil millones");
    expect(formatearMontoAbreviado(5.5e6, "CLP")).toBe("$5,5 millones");
  });
});

describe("formatearVolumen", () => {
  it("abrevia en M y mil", () => {
    expect(formatearVolumen(1_200_000)).toBe("1,2 M");
    expect(formatearVolumen(350_000)).toBe("350 mil");
    expect(formatearVolumen(820)).toBe("820");
  });
});

describe("fechas en hora de Chile", () => {
  it("horario de verano (UTC−3)", () => {
    expect(formatearFechaHora("2026-12-03T15:41:00Z")).toBe("3 dic 2026, 12:41");
    expect(formatearHora("2026-12-03T15:41:00Z")).toBe("12:41");
  });

  it("horario de invierno (UTC−4)", () => {
    expect(formatearFechaHora("2026-07-15T16:00:00Z")).toBe("15 jul 2026, 12:00");
  });

  it("una fecha de sesión no se corre por la zona horaria", () => {
    expect(formatearFecha("2026-12-03")).toBe("3 dic 2026");
  });
});
