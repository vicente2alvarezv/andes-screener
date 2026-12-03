import { describe, expect, it } from "vitest";
import { resolverFechaBase } from "@/lib/calculos/fechas-base";
import { calcularVariacion, calcularVariacionDesde } from "@/lib/calculos/variaciones";
import { serie } from "./helpers/series";

const precios = (n: number) => Array.from({ length: n }, (_, i) => 100 + i);

describe("resolverFechaBase", () => {
  // 2026-11-02 es lunes.
  const datos = serie("2026-11-02", [10, 11, 12, 13, 14, 15], { feriados: ["2026-11-04"] });

  it("devuelve la sesión exacta si existe", () => {
    expect(resolverFechaBase(datos, "2026-11-03")?.cierre).toBe(11);
  });

  it("un fin de semana resuelve al viernes anterior", () => {
    expect(resolverFechaBase(datos, "2026-11-08")?.fecha).toBe("2026-11-06");
  });

  it("un feriado resuelve al día hábil anterior", () => {
    expect(resolverFechaBase(datos, "2026-11-04")?.fecha).toBe("2026-11-03");
  });

  it("una fecha anterior a los datos no tiene base", () => {
    expect(resolverFechaBase(datos, "2026-10-30")).toBeNull();
  });
});

describe("calcularVariacion", () => {
  it("1D compara con el cierre anterior", () => {
    const r = calcularVariacion(serie("2026-11-02", [100, 102]), "1D");
    expect(r.ok && r.variacion).toBeCloseTo(0.02, 10);
  });

  it("cuenta sesiones, no días corridos, aunque haya fines de semana y feriados", () => {
    // 2026-11-23 es lunes; el jueves 26 es feriado en la serie.
    const datos = serie("2026-11-23", precios(8), { feriados: ["2026-11-26"] });
    const r = calcularVariacion(datos, "1S");
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.sesiones).toBe(5);
    expect(r.base.cierre).toBe(102);
    expect(r.variacion).toBeCloseTo(107 / 102 - 1, 10);
  });

  it("YTD parte del último cierre del año anterior", () => {
    // 2025-12-29 es lunes; el 1 de enero es feriado.
    const datos = serie("2025-12-29", [50, 51, 52, 60, 66], { feriados: ["2026-01-01"] });
    const r = calcularVariacion(datos, "YTD");
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.base.fecha).toBe("2025-12-31");
    expect(r.variacion).toBeCloseTo(66 / 52 - 1, 10);
  });

  it("sin historia suficiente devuelve el motivo, no un número", () => {
    expect(calcularVariacion(serie("2026-01-05", precios(100)), "1A")).toEqual({
      ok: false,
      motivo: "historia-insuficiente",
    });
    expect(calcularVariacion(serie("2026-01-05", precios(3)), "YTD")).toEqual({
      ok: false,
      motivo: "historia-insuficiente",
    });
  });

  it("una serie vacía no tiene datos", () => {
    expect(calcularVariacion([], "1D")).toEqual({ ok: false, motivo: "sin-datos" });
  });

  it("puede terminar en una fecha pasada", () => {
    const datos = serie("2026-11-02", [100, 110, 121, 50]);
    const r = calcularVariacion(datos, "1D", { hasta: "2026-11-04" });
    expect(r.ok && r.variacion).toBeCloseTo(0.1, 10);
  });

  it("usa cierres ajustados por dividendos", () => {
    const datos = serie("2026-11-02", [100, 98]);
    datos[0]!.cierreAjustado = 98; // ajuste por un dividendo de $2 cortado el segundo día
    const r = calcularVariacion(datos, "1D");
    expect(r.ok && r.variacion).toBe(0);
  });
});

describe("calcularVariacionDesde (máquina del tiempo)", () => {
  const datos = serie("2025-12-29", [50, 51, 52, 60, 66], { feriados: ["2026-01-01"] });

  it("desde el 31 de diciembre da lo mismo que YTD", () => {
    const desde = calcularVariacionDesde(datos, "2025-12-31");
    const ytd = calcularVariacion(datos, "YTD");
    expect(desde).toEqual(ytd);
  });

  it("una fecha base en fin de semana usa el cierre anterior", () => {
    const r = calcularVariacionDesde(datos, "2026-01-01");
    expect(r.ok && r.base.fecha).toBe("2025-12-31");
  });

  it("rechaza rangos invertidos o vacíos", () => {
    expect(calcularVariacionDesde(datos, "2026-01-05", "2026-01-02")).toEqual({
      ok: false,
      motivo: "rango-invalido",
    });
    expect(calcularVariacionDesde(datos, "2026-01-05")).toEqual({
      ok: false,
      motivo: "rango-invalido",
    });
  });

  it("una fecha anterior a los datos no tiene base", () => {
    expect(calcularVariacionDesde(datos, "2024-06-01")).toEqual({
      ok: false,
      motivo: "historia-insuficiente",
    });
  });
});
