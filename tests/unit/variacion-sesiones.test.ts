import { describe, expect, it } from "vitest";
import { SESIONES_SEIS_MESES } from "@/config/fondos";
import { calcularVariacionSesiones } from "@/lib/calculos/variaciones";
import { serie } from "./helpers/series";

describe("calcularVariacionSesiones (6 meses de los fondos)", () => {
  it("compara el último cierre con el de 126 sesiones antes", () => {
    const precios = Array.from({ length: 200 }, (_, i) => 100 + i);
    const r = calcularVariacionSesiones(serie("2026-01-05", precios), SESIONES_SEIS_MESES);
    expect(r.ok && r.variacion).toBeCloseTo(299 / 173 - 1, 10);
  });

  it("sin historia suficiente no inventa un número", () => {
    const r = calcularVariacionSesiones(serie("2026-06-01", [100, 101, 102]), SESIONES_SEIS_MESES);
    expect(r).toEqual({ ok: false, motivo: "historia-insuficiente" });
    expect(calcularVariacionSesiones([], 5)).toEqual({ ok: false, motivo: "sin-datos" });
  });
});
