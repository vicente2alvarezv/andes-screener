import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { resumirFondos, ultimaCarteraPorFondo } from "@/lib/calculos/fondos";
import { leerCartera, type FilaCartera } from "@/lib/providers/cmf-fondos";

/**
 * Extractos reales de la CMF bajados el 2026-12-07: noviembre (sin Security Gold, porque BICE aún
 * no lo informaba) y las filas de Security Gold (RUN 8118) en octubre.
 */
const leer = (archivo: string) =>
  new TextDecoder("utf-8").decode(readFileSync(`tests/unit/fixtures/${archivo}`));
const noviembre = leerCartera(leer("cmf-cartera-naci-2026-11.txt"), "NACI");
const goldOctubre = leerCartera(leer("cmf-cartera-naci-2026-10-gold.txt"), "NACI");

const fila = (run: string, porcentaje: number): FilaCartera => ({
  run,
  nombreFondo: `FONDO ${run}`,
  nemotecnico: "X",
  emisor: null,
  tipo: "BE",
  pais: "CL",
  porcentaje,
  archivo: "NACI",
});

describe("ultimaCarteraPorFondo", () => {
  it("recupera un fondo que aún no informa el último mes con su cartera anterior", () => {
    expect(noviembre.some((f) => f.run === "8118")).toBe(false);
    const { filas, periodoDe } = ultimaCarteraPorFondo([
      { periodo: "2026-11", filas: noviembre },
      { periodo: "2026-10", filas: goldOctubre },
    ]);
    expect(periodoDe.get("8118")).toBe("2026-10");
    expect(periodoDe.get("9019")).toBe("2026-11");
    const gold = resumirFondos(filas.filter((f) => f.run === "8118"))[0]!;
    expect(gold.nombre).toBe("GOLD");
    expect(gold.totalPorTipo.bonos).toBeGreaterThan(50);
  });

  it("no mezcla meses: un fondo usa solo las filas de su mes más reciente", () => {
    const { filas, periodoDe } = ultimaCarteraPorFondo([
      { periodo: "2026-10", filas: [fila("1", 40), fila("1", 60)] },
      { periodo: "2026-11", filas: [fila("1", 100)] },
    ]);
    expect(periodoDe.get("1")).toBe("2026-11");
    expect(filas.map((f) => f.porcentaje)).toEqual([100]);
  });

  it("solo recupera de meses anteriores los fondos que siguen vigentes", () => {
    const { periodoDe } = ultimaCarteraPorFondo(
      [
        { periodo: "2026-11", filas: [fila("1", 100)] },
        { periodo: "2026-10", filas: [fila("2", 100), fila("3", 100)] },
      ],
      new Set(["1", "2"]),
    );
    expect([...periodoDe.keys()].sort()).toEqual(["1", "2"]);
  });
});
