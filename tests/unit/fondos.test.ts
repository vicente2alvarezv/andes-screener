import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { inversionesDeFondo, porPais, resumirFondos, type Universos } from "@/lib/calculos/fondos";
import {
  grupoDeTipo,
  leerCartera,
  leerListadoFondos,
  mesAnterior,
  textoMes,
} from "@/lib/providers/cmf-fondos";

/** Extractos reales de la cartera de noviembre 2026, bajados de la CMF el 2026-12-07. */
const leer = (archivo: string) =>
  new TextDecoder("utf-8").decode(readFileSync(`tests/unit/fixtures/${archivo}`));
const nacional = leerCartera(leer("cmf-cartera-naci-2026-11.txt"), "NACI");
const extranjera = leerCartera(leer("cmf-cartera-extr-2026-11.txt"), "EXTR");
const filas = [...nacional, ...extranjera];

const UNIVERSOS: Universos = {
  chile: new Map([
    ["CHILE", "Banco de Chile"],
    ["SQM-B", "SQM"],
    ["LTM", "LATAM"],
  ]),
  internacional: new Map([["BAP", "Credicorp"]]),
};

describe("cartera de fondos mutuos (CMF)", () => {
  it("lee las columnas del archivo nacional", () => {
    expect(nacional[0]).toMatchObject({
      run: "9019",
      nombreFondo: "ETF IT NOW MSCI IPSA",
      tipo: "ACC",
      pais: "CL",
      emisor: null,
      archivo: "NACI",
    });
  });

  it("lee país, tipo y emisor del archivo extranjero", () => {
    expect(extranjera[0]).toEqual({
      run: "8032",
      nombreFondo: "BICE BALANCEADO",
      nemotecnico: "BIGBECU LX",
      emisor: "Bice Inversiones - Global Equi",
      tipo: "CFME",
      pais: "LU",
      porcentaje: 2.468,
      archivo: "EXTR",
    });
  });

  it("decodifica acentos y eñes (el archivo viene en UTF-8)", () => {
    expect(nacional.some((f) => f.nombreFondo === "FM BCI EST UF H5AÑOS")).toBe(true);
  });

  it("prueba de cordura: el ETF del MSCI IPSA tiene 31 acciones que suman ~99,4 %", () => {
    const etf = inversionesDeFondo(filas, "9019", UNIVERSOS);
    expect(etf).toHaveLength(31);
    expect(etf.every((i) => i.tipo === "ACC" && i.grupo === "acciones")).toBe(true);
    const suma = etf.reduce((s, i) => s + i.porcentaje, 0);
    expect(suma).toBeGreaterThan(99);
    expect(suma).toBeLessThanOrEqual(100);
    expect(etf[0]).toEqual({
      nemotecnico: "CHILE",
      nombre: "Banco de Chile",
      tipo: "ACC",
      grupo: "acciones",
      pais: "CL",
      porcentaje: 13.112,
      clave: "chile:CHILE",
      // RUT del Banco de Chile, como lo informa la CMF.
      idEmisor: "97004000",
    });
    // Una acción que Andes no reconoce queda sin clave en vez de adivinarla.
    expect(etf.find((i) => i.nemotecnico === "SALFACORP")?.clave).toBeNull();
  });

  it("suma la misma acción repartida en varias filas", () => {
    const filasSqm = nacional.filter((f) => f.run === "8142" && f.nemotecnico === "VAPORES");
    expect(filasSqm.length).toBe(4);
    const sqm = inversionesDeFondo(filas, "8142", UNIVERSOS).filter(
      (i) => i.nemotecnico === "VAPORES",
    );
    expect(sqm).toHaveLength(1);
    expect(sqm[0]!.porcentaje).toBeCloseTo(
      filasSqm.reduce((s, f) => s + f.porcentaje, 0),
      3,
    );
  });

  it("agrupa por RUN: dos fondos con el mismo nombre no se mezclan", () => {
    const iguales = resumirFondos(filas).filter((f) => f.nombre === "CHILE EQUITIES");
    expect(iguales.map((f) => f.run).sort()).toEqual(["9414", "9936"]);
  });

  it("resume la mezcla por tipo, acciones chilenas y extranjero", () => {
    const etf = resumirFondos(filas).find((f) => f.run === "9019")!;
    expect(etf.acciones).toBeCloseTo(99.38, 1);
    expect(etf.totalPorTipo.acciones).toBe(etf.acciones);
    expect(etf.extranjero).toBe(0);
    const emergentes = resumirFondos(filas).find((f) => f.run === "8054")!;
    expect(emergentes.acciones).toBe(0);
    expect(emergentes.extranjero).toBeGreaterThan(0);
    expect(emergentes.totalPorTipo.fondos).toBe(emergentes.extranjero);
    const monetario = resumirFondos(filas).find((f) => f.run === "8011")!;
    expect(monetario.totalPorTipo.bonos).toBeGreaterThan(0);
    expect(monetario.acciones).toBe(0);
  });

  it("reparte por país del emisor", () => {
    const paises = porPais(inversionesDeFondo(filas, "8054", UNIVERSOS));
    expect(paises.map((p) => p.pais)).toContain("IE");
  });

  it("clasifica los códigos de la circular y deja lo desconocido en otros", () => {
    expect(grupoDeTipo("ACC")).toBe("acciones");
    expect(grupoDeTipo("ADR")).toBe("acciones");
    expect(grupoDeTipo("BTU")).toBe("bonos");
    expect(grupoDeTipo("DPC")).toBe("depositos");
    expect(grupoDeTipo("ETFA")).toBe("fondos");
    expect(grupoDeTipo("XYZ")).toBe("otros");
  });

  it("solo reconoce acciones extranjeras que cotizan en EE.UU.", () => {
    const fila = {
      run: "8098",
      nombreFondo: "LATAM EQUITY",
      emisor: "Credicorp LTD",
      tipo: "ACE",
      pais: "PE",
      porcentaje: 3.305,
      archivo: "EXTR" as const,
    };
    const [enEeuu] = inversionesDeFondo(
      [{ ...fila, nemotecnico: "BAP US EQUITY" }],
      "8098",
      UNIVERSOS,
    );
    expect(enEeuu!.clave).toBe("internacional:BAP");
    const [enLima] = inversionesDeFondo(
      [{ ...fila, nemotecnico: "BAP PE EQUITY" }],
      "8098",
      UNIVERSOS,
    );
    expect(enLima).toMatchObject({ clave: null, nombre: "Credicorp LTD" });
  });

  it("rechaza un archivo con otro formato en vez de leerlo a medias", () => {
    expect(() => leerCartera("<html>error</html>", "NACI")).toThrow();
    const roto = ["Run Fondo;Nombre Fondo", "8011;VISION;a;b", "8011;VISION;c;d"].join("\n");
    expect(() => leerCartera(roto, "NACI")).toThrow(/no se pudieron leer/);
  });

  it("lee nombre completo y administradora del listado de fondos", () => {
    const fichas = leerListadoFondos(leer("cmf-listado-fondos.html"));
    expect(fichas.get("9019")).toEqual({
      nombreLargo: "FONDO MUTUO ETF IT NOW MSCI IPSA",
      administradora: "ITAU ADMINISTRADORA GENERAL DE FONDOS S.A.",
    });
    const resumen = resumirFondos(filas, fichas).find((f) => f.run === "9019");
    expect(resumen?.administradora).toBe("ITAU ADMINISTRADORA GENERAL DE FONDOS S.A.");
  });

  it("calcula el mes anterior, también en enero", () => {
    expect(mesAnterior({ año: 2026, mes: 12 })).toEqual({ año: 2026, mes: 11 });
    expect(textoMes(mesAnterior({ año: 2027, mes: 1 }))).toBe("2026-12");
  });
});
