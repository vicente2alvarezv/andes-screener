import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { elegirSerie, leerListadoAafm, leerRetornos } from "@/lib/providers/aafm";

/** Extractos reales del comparador de la AAFM bajados el 2026-12-07. */
const json = (archivo: string): unknown =>
  JSON.parse(readFileSync(`tests/unit/fixtures/${archivo}`, "utf8"));

describe("comparador de fondos de la AAFM", () => {
  it("lee el listado con el RUN de la CMF", () => {
    const fondos = leerListadoAafm(json("aafm-fondos.json"));
    expect(fondos.map((f) => f.run).sort()).toEqual(["10622", "8118", "9019"]);
    expect(fondos.find((f) => f.run === "8118")).toEqual({
      id: "c1cc9741-5170-4cb2-b272-2ec674cd9d5d",
      run: "8118",
      moneda: "CLP",
    });
  });

  it("usa la serie A de Security Gold, no la APV ni las institucionales que rinden más", () => {
    const gold = leerRetornos(json("aafm-retornos-security-gold.json"))!;
    expect(gold.run).toBe("8118");
    expect(gold.serie).toBe("A");
    expect(gold.rentabilidad).toEqual({
      mes: 0,
      tresMeses: 1,
      seisMeses: 1.97,
      año: 5.48,
      unAño: 5.6,
    });
  });

  it("sin serie A elige la común más antigua y descarta montos mínimos altos", () => {
    const base = {
      type: null,
      is_institutional: false,
      end_date: null,
      standard_periods_returns: { mtd: 1 },
    };
    const serie = elegirSerie(
      [
        { ...base, name: "ALTO", min_amount: 800_000_000, start_date: "2001-01-01" },
        { ...base, name: "B", min_amount: 0, start_date: "2010-01-01" },
        { ...base, name: "C", min_amount: 0, start_date: "2005-01-01" },
        { ...base, name: "APV", type: "APV", min_amount: 0, start_date: "2000-01-01" },
      ],
      "CLP",
    );
    expect(serie?.name).toBe("C");
  });

  it("falla con una respuesta que no es la esperada", () => {
    expect(() => leerRetornos({ error: "x" })).toThrow();
    expect(() => leerListadoAafm({ fondos: [] })).toThrow();
  });
});
