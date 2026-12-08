import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  diasHabiles,
  retornosSemanales,
  trimestresEntre,
  valoresEn,
} from "@/lib/calculos/series-fondos";
import { curvaDesde } from "@/lib/calculos/rentabilidad-fondo";
import { diasDeSerie, leerPagina } from "@/lib/providers/aafm";

/** ETF It Now MSCI IPSA del 25 nov al 6 dic de 2026 (AAFM): repartió el 26 nov y el 2 dic. */
const etf = diasDeSerie(
  leerPagina(JSON.parse(readFileSync("tests/unit/fixtures/aafm-serie-etf-ipsa.json", "utf8")))
    .series,
);

describe("series semanales de los fondos", () => {
  it("el retorno de viernes a viernes suma el dividendo una vez, igual que la curva", () => {
    const [retorno] = retornosSemanales(etf, ["2026-11-27", "2026-12-04"]);
    const curva = curvaDesde(etf, "2026-11-27");
    const alViernes = curva.puntos.find((p) => p.fecha === "2026-12-04")!.acumulado / 100;
    expect(retorno).toBeCloseTo(alViernes, 5);
  });

  it("deja null las semanas sin valor y no rellena", () => {
    // El extracto parte el 25 nov: las semanas que terminan antes no tienen valor de inicio.
    expect(
      retornosSemanales(etf, ["2026-11-13", "2026-11-20", "2026-11-27", "2026-12-04"]),
    ).toEqual([null, null, expect.any(Number)]);
    // Un viernes sin valor en los 4 días previos tampoco se rellena con uno más antiguo.
    expect(
      retornosSemanales(
        etf.filter((d) => d.fecha <= "2026-11-28"),
        ["2026-11-27", "2026-12-04"],
      ),
    ).toEqual([null]);
  });

  it("entrega el valor cuota de cada día hábil con 6 cifras, null si falta", () => {
    const dias = diasHabiles("2026-11-27", "2026-12-04");
    expect(dias).toEqual([
      "2026-11-27",
      "2026-11-30",
      "2026-12-01",
      "2026-12-02",
      "2026-12-03",
      "2026-12-04",
    ]);
    const valores = valoresEn(etf, ["2026-11-24", ...dias]);
    expect(valores[0]).toBeNull();
    expect(
      valores.slice(1).every((v) => v !== null && String(v).replace(/\D/g, "").length <= 6),
    ).toBe(true);
  });

  it("parte el rango en trimestres de calendario de hasta 92 días", () => {
    expect(trimestresEntre("2025-11-24", "2026-12-04")).toEqual([
      { inicio: "2025-10-01", fin: "2025-12-31", cerrado: true },
      { inicio: "2026-01-01", fin: "2026-03-31", cerrado: true },
      { inicio: "2026-04-01", fin: "2026-06-30", cerrado: true },
      { inicio: "2026-07-01", fin: "2026-09-30", cerrado: true },
      { inicio: "2026-10-01", fin: "2026-12-04", cerrado: false },
    ]);
  });
});
