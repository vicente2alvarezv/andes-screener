import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { cierreDeMes, describirInversion, perfilDeuda } from "@/lib/calculos/deuda";
import { inversionesDeFondo, type InversionFondo } from "@/lib/calculos/fondos";
import { leerCartera } from "@/lib/providers/cmf-fondos";

/** Cartera real de Security Gold a octubre de 2026 (CMF). */
const filas = leerCartera(
  new TextDecoder("utf-8").decode(
    readFileSync("tests/unit/fixtures/cmf-cartera-naci-2026-10-gold.txt"),
  ),
  "NACI",
);
const universos = { chile: new Map(), internacional: new Map() };
const inversiones = inversionesDeFondo(filas, "8118", universos);
const suma = (tramos: { porcentaje: number }[]) => tramos.reduce((s, t) => s + t.porcentaje, 0);

describe("deuda de un fondo", () => {
  it("lee vencimiento, moneda y clasificación del archivo nacional", () => {
    const badal = filas.find((f) => f.nemotecnico === "BADAL-A")!;
    expect(badal.deuda).toEqual({
      rutEmisor: "76215634",
      vencimiento: "2034-06-01",
      unidad: "UF",
      clasificacion: "AA",
    });
  });

  it("resume a Security Gold: casi todo deuda, con tramos que suman 100", () => {
    const perfil = perfilDeuda(inversiones, cierreDeMes("2026-10"))!;
    expect(perfil.total).toBeGreaterThan(95);
    for (const tramos of [perfil.emisor, perfil.plazo, perfil.moneda, perfil.clasificacion]) {
      expect(suma(tramos)).toBeCloseTo(100, 0);
    }
    expect(perfil.emisor.map((t) => t.id)).toEqual(expect.arrayContaining(["estado", "empresas"]));
    expect(perfil.moneda[0]!.nombre).toBe("En UF");
    expect(perfil.plazoPromedio).toBeGreaterThan(1);
    expect(perfil.plazoPromedio).toBeLessThan(10);
  });

  it("no arma perfil para un fondo casi sin deuda", () => {
    const acciones: InversionFondo[] = [
      {
        nemotecnico: "SQM-B",
        tipo: "ACC",
        grupo: "acciones",
        pais: "CL",
        porcentaje: 97,
        clave: null,
      },
      { nemotecnico: "X", tipo: "DPC", grupo: "depositos", pais: "CL", porcentaje: 2, clave: null },
    ];
    expect(perfilDeuda(acciones, "2026-10-31")).toBeNull();
  });

  it("describe un bono de la Tesorería y un depósito de un banco conocido", () => {
    const base = { grupo: "bonos" as const, pais: "CL", porcentaje: 1, clave: null };
    expect(
      describirInversion({
        ...base,
        nemotecnico: "BTU0190930",
        tipo: "BTU",
        deuda: {
          rutEmisor: "60805000",
          vencimiento: "2030-09-01",
          unidad: "UF",
          clasificacion: null,
        },
      }),
    ).toEqual({
      titulo: "Bono de la Tesorería en UF",
      detalle: ["vence sept 2030", "en UF", "BTU0190930"],
    });
    expect(
      describirInversion({
        ...base,
        grupo: "depositos",
        nemotecnico: "FNBCI-010227",
        tipo: "DPC",
        deuda: {
          rutEmisor: "97006000",
          vencimiento: "2027-02-01",
          unidad: "$$",
          clasificacion: "N-1",
        },
      }).titulo,
    ).toBe("Depósito a plazo BCI");
  });

  it("calcula el cierre de cada mes", () => {
    expect(cierreDeMes("2026-10")).toBe("2026-10-31");
    expect(cierreDeMes("2028-02")).toBe("2028-02-29");
  });
});
