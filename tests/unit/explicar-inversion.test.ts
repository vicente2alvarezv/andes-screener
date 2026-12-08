import { describe, expect, it } from "vitest";
import { explicarInversion, objetivoEtf, simboloBolsa } from "@/lib/calculos/explicar-inversion";
import type { InversionFondo } from "@/lib/calculos/fondos";

const base = { pais: "US", porcentaje: 5, clave: null } as const;

describe("qué es cada inversión de un fondo", () => {
  it("traduce códigos de bolsa estilo Bloomberg a Yahoo, o null si no los conoce", () => {
    expect(simboloBolsa("EWT US")).toBe("EWT");
    expect(simboloBolsa("AGG US Equity")).toBe("AGG");
    expect(simboloBolsa("CEMA LN")).toBe("CEMA.L");
    expect(simboloBolsa("ICHN NA")).toBe("ICHN.AS");
    expect(simboloBolsa("BIGBECU LX")).toBeNull();
    expect(simboloBolsa("US912797VH74")).toBeNull();
  });

  it("dice qué sigue un ETF solo si su nombre lo dice", () => {
    expect(objetivoEtf("Ishares Msci Taiwan Etf")).toBe("acciones de Taiwán");
    expect(objetivoEtf("ISHARES 10-20 YEAR TREASURY BO")).toBe(
      "bonos del Tesoro de Estados Unidos",
    );
    expect(objetivoEtf("Ishares Msci Em Asia Ucits Etf")).toBe("acciones de Asia");
    expect(objetivoEtf("Fondo X")).toBeNull();
  });

  it("explica un ETF y busca su rentabilidad en bolsa", () => {
    const etf: InversionFondo = {
      ...base,
      nemotecnico: "EWT US",
      nombre: "Ishares Msci Taiwan Etf",
      tipo: "ETFA",
      grupo: "fondos",
    };
    const e = explicarInversion(etf);
    expect(e.resumen).toBe("ETF que sigue acciones de Taiwán");
    expect(e.rentabilidad).toEqual({ tipo: "bolsa", simbolo: "EWT" });
  });

  it("enlaza las cuotas de otro fondo chileno por su RUN", () => {
    const cuota: InversionFondo = {
      ...base,
      pais: "CL",
      nemotecnico: "CFMBICBMEK",
      tipo: "CFM",
      grupo: "fondos",
      idEmisor: "8475",
    };
    const e = explicarInversion(cuota, (run) => (run === "8475" ? "BICE Mundo" : null));
    expect(e.titulo).toBe("BICE Mundo");
    expect(e.rentabilidad).toEqual({ tipo: "fondo", run: "8475" });
  });

  it("un bono nacional no inventa rentabilidad: dice por qué no la hay", () => {
    const bono: InversionFondo = {
      ...base,
      pais: "CL",
      nemotecnico: "BTU0190930",
      tipo: "BTU",
      grupo: "bonos",
      deuda: {
        rutEmisor: "60805000",
        vencimiento: "2030-09-01",
        unidad: "UF",
        clasificacion: null,
      },
    };
    const e = explicarInversion(bono);
    expect(e.resumen).toBe("Deuda del Estado de Chile, en UF");
    expect(e.rentabilidad).toBeNull();
    expect(e.sinRentabilidad).toMatch(/no mostramos su rentabilidad/);
    expect(e.parrafos.join(" ")).toMatch(/reajusta con la inflación/);
  });
});
