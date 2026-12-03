import { describe, expect, it } from "vitest";
import { repararSerieDiaria, resumirIntradiaPorDia } from "@/lib/providers/reparacion";
import { calcularVariacion } from "@/lib/calculos/variaciones";
import { serie } from "./helpers/series";

const ts = (iso: string) => Date.parse(iso) / 1000;

describe("resumirIntradiaPorDia", () => {
  it("agrupa por fecha de Santiago: último cierre no nulo y suma de volumen", () => {
    const porDia = resumirIntradiaPorDia(
      [
        { t: ts("2026-12-02T13:30:00Z"), cierre: 100, volumen: 10 },
        { t: ts("2026-12-02T19:30:00Z"), cierre: 104, volumen: 30 },
        { t: ts("2026-12-02T20:00:00Z"), cierre: null, volumen: null },
        { t: ts("2026-12-03T13:30:00Z"), cierre: 105, volumen: 5 },
      ],
      "America/Santiago",
    );
    expect(porDia.get("2026-12-02")).toEqual({ cierre: 104, volumen: 40 });
    expect(porDia.get("2026-12-03")).toEqual({ cierre: 105, volumen: 5 });
  });
});

describe("repararSerieDiaria", () => {
  // Lunes 30 nov con datos; 1 y 2 dic "congelados" (mismo cierre, volumen 0).
  const diaria = serie("2026-11-30", [5500, 5500, 5500, 5960]);
  diaria[1]!.volumen = 0;
  diaria[2]!.volumen = 0;
  diaria[2]!.cierreAjustado = 5445; // factor de ajuste 0,99 por un dividendo posterior

  const intradia = new Map([
    ["2026-12-01", { cierre: 5600, volumen: 348_925 }],
    ["2026-12-02", { cierre: 5685, volumen: 181_998 }],
  ]);

  it("reemplaza los días congelados por el último precio intradía y los marca", () => {
    const { sesiones, reparadas } = repararSerieDiaria(diaria, intradia);
    expect(reparadas).toBe(2);
    expect(sesiones[1]).toEqual({
      fecha: "2026-12-01",
      cierre: 5600,
      cierreAjustado: 5600,
      volumen: 348_925,
      aproximada: true,
    });
    expect(sesiones[2]!.cierreAjustado).toBeCloseTo(5685 * 0.99, 8);
  });

  it("no toca los días con volumen", () => {
    const { sesiones } = repararSerieDiaria(diaria, intradia);
    expect(sesiones[0]).toBe(diaria[0]);
    expect(sesiones[3]).toBe(diaria[3]);
  });

  it("sin datos intradía el día queda como venía", () => {
    const { sesiones, reparadas } = repararSerieDiaria(diaria, new Map());
    expect(reparadas).toBe(0);
    expect(sesiones[1]).toBe(diaria[1]);
  });

  it("la variación 1D deja de compararse contra un cierre congelado y avisa que es aproximada", () => {
    const { sesiones } = repararSerieDiaria(diaria, intradia);
    const r = calcularVariacion(sesiones, "1D");
    expect(r.ok && r.base.cierre).toBe(5685);
    expect(r.ok && r.aproximada).toBe(true);
  });
});
