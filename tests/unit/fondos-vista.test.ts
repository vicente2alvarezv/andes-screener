import { describe, expect, it } from "vitest";
import { opcionDesdeRuta } from "@/config/mercados";
import { seccionDesdeAtajo } from "@/lib/atajos";
import {
  carterasDeAcciones,
  categoriaFondo,
  compararConIndice,
  movimientoPonderado,
} from "@/lib/calculos/fondos";
import { colorCelda } from "@/lib/calculos/heatmap";
import {
  administradoraCorta,
  celdasContraIndice,
  celdasHoy,
  celdasPeriodo,
  formatearPuntos,
  GRUPO_SIN_COTIZAR,
  nombreFondoVisible,
  type CotizacionHoy,
} from "@/lib/fondos-vista";
import type { FilaCartera } from "@/lib/providers/cmf-fondos";

const total = (acciones: number, bonos = 0, depositos = 0) => ({
  acciones,
  bonos,
  depositos,
  fondos: 0,
  otros: 0,
});

describe("sección Fondos", () => {
  it("arma la cartera de acciones chilenas sumando filas repetidas", () => {
    const fila = (run: string, nemotecnico: string, tipo: string, porcentaje: number) =>
      ({
        run,
        nombreFondo: "X",
        nemotecnico,
        emisor: null,
        tipo,
        pais: "CL",
        porcentaje,
        archivo: "NACI",
      }) satisfies FilaCartera;
    const carteras = carterasDeAcciones(
      [
        fila("1", "VAPORES", "ACC", 0.1),
        fila("1", "VAPORES", "ACC", 0.2),
        fila("1", "CHILE", "ACC", 5),
        fila("1", "BCHI", "BB", 9),
        fila("2", "CHILE", "ACC", 3),
      ],
      new Set(["1"]),
    );
    expect(Object.keys(carteras)).toEqual(["1"]);
    expect(carteras["1"]).toEqual([
      { ticker: "CHILE", porcentaje: 5 },
      { ticker: "VAPORES", porcentaje: 0.3 },
    ]);
  });

  it("clasifica los fondos por lo que más tienen", () => {
    expect(categoriaFondo({ acciones: 95, extranjero: 0, totalPorTipo: total(95) })).toBe(
      "acciones-chile",
    );
    expect(categoriaFondo({ acciones: 0, extranjero: 80, totalPorTipo: total(0) })).toBe(
      "extranjero",
    );
    expect(categoriaFondo({ acciones: 0, extranjero: 0, totalPorTipo: total(0, 50, 40) })).toBe(
      "deuda",
    );
    expect(categoriaFondo({ acciones: 30, extranjero: 30, totalPorTipo: total(30, 30) })).toBe(
      "mixto",
    );
  });

  it("promedia la variación de hoy según el peso, sin contar las acciones sin dato", () => {
    const m = movimientoPonderado(
      [
        { ticker: "A", porcentaje: 30 },
        { ticker: "B", porcentaje: 10 },
        { ticker: "C", porcentaje: 10 },
      ],
      new Map([
        ["A", 0.01],
        ["B", -0.03],
        ["C", null],
      ]),
    );
    expect(m!.variacion).toBeCloseTo((0.01 * 30 - 0.03 * 10) / 40, 10);
    expect(m!.cubre).toBeCloseTo(0.8, 10);
    expect(movimientoPonderado([{ ticker: "Z", porcentaje: 1 }], new Map())).toBeNull();
  });

  it("compara con el índice sobre el total de acciones de cada uno", () => {
    const { coincidencia, diferencias } = compararConIndice(
      [
        { ticker: "A", porcentaje: 60 },
        { ticker: "B", porcentaje: 20 },
      ],
      [
        { ticker: "A", porcentaje: 50 },
        { ticker: "C", porcentaje: 50 },
      ],
    );
    // Fondo: A 75 %, B 25 %. Índice: A 50 %, C 50 %. En común: 50 % de A.
    expect(coincidencia).toBeCloseTo(0.5, 10);
    expect(diferencias[0]).toEqual({ ticker: "C", fondo: 0, indice: 0.5 });
    const igual = compararConIndice(
      [{ ticker: "A", porcentaje: 2 }],
      [{ ticker: "A", porcentaje: 9 }],
    );
    expect(igual.coincidencia).toBeCloseTo(1, 10);
  });

  it("pinta el mapa con la variación de hoy y deja en gris lo que Andes no cotiza", () => {
    const cotizaciones = new Map<string, CotizacionHoy>([
      [
        "CHILE",
        {
          nombreCorto: "Banco de Chile",
          sector: "Financiero",
          simbolo: "CHILE.SN",
          variacion: -0.03,
          aproximada: false,
          porPeriodo: { "1D": -0.03, "1S": 0.01, "1M": null, "3M": 0.2, "6M": 0.09, "1A": 0.5 },
        },
      ],
    ]);
    const [chile, otra] = celdasHoy(
      [
        { ticker: "CHILE", porcentaje: 13.1 },
        { ticker: "NUEVAPOLAR", porcentaje: 0.2 },
      ],
      cotizaciones,
    );
    expect(chile).toMatchObject({
      grupo: "Financiero",
      simbolo: "CHILE.SN",
      color: colorCelda(-1),
    });
    expect(chile!.etiqueta).toBe("−3,00%");
    expect(otra).toMatchObject({ grupo: GRUPO_SIN_COTIZAR, simbolo: null, etiqueta: "—" });
    expect(otra!.color).toBe(colorCelda(null));
  });

  it("pinta otros periodos con su propia escala y sin dato en gris", () => {
    const cotizaciones = new Map<string, CotizacionHoy>([
      [
        "CHILE",
        {
          nombreCorto: "Banco de Chile",
          sector: "Financiero",
          simbolo: "CHILE.SN",
          variacion: -0.03,
          aproximada: true,
          porPeriodo: { "1D": -0.03, "1S": 0.01, "1M": null, "3M": 0.2, "6M": 0.09, "1A": 0.5 },
        },
      ],
    ]);
    const acciones = [{ ticker: "CHILE", porcentaje: 10 }];
    // 6 meses satura en ±18 %: +9 % es la mitad del verde.
    expect(celdasPeriodo(acciones, cotizaciones, "6M")[0]).toMatchObject({
      etiqueta: "+9,00%",
      color: colorCelda(0.5),
    });
    expect(celdasPeriodo(acciones, cotizaciones, "1M")[0]!.color).toBe(colorCelda(null));
    // Solo el cierre de hoy puede venir aproximado.
    expect(celdasPeriodo(acciones, cotizaciones, "1D")[0]!.etiqueta).toBe("≈−3,00%");
    expect(celdasPeriodo(acciones, cotizaciones, "1A")[0]!.etiqueta).toBe("+50,00%");
  });

  it("marca en puntos porcentuales cuánto más o menos pesa que en el IPSA", () => {
    const [celda] = celdasContraIndice(
      [{ ticker: "BCI", porcentaje: 8 }],
      new Map([["BCI", 0.081]]),
      new Map([["BCI", 0.071]]),
      new Map(),
    );
    expect(celda!.etiqueta).toBe("+1,0 pp");
    expect(celda!.color).toContain("var(--fondo-sobre)");
    expect(formatearPuntos(-0.017)).toBe("−1,7 pp");
    expect(formatearPuntos(0.0001)).toBe("0,0 pp");
  });

  it("muestra nombres legibles de fondos y administradoras", () => {
    expect(nombreFondoVisible("FONDO MUTUO ETF IT NOW MSCI IPSA")).toBe("ETF It Now MSCI IPSA");
    expect(nombreFondoVisible("FONDO MUTUO BICE ACCIONES CHILE SELECTIVO")).toBe(
      "BICE Acciones Chile Selectivo",
    );
    expect(nombreFondoVisible("FONDO MUTUO RENTA A PLAZO")).toBe("Renta a Plazo");
    expect(administradoraCorta("ITAU ADMINISTRADORA GENERAL DE FONDOS S.A.")).toBe("Itau");
    expect(administradoraCorta("BTG PACTUAL CHILE S.A. ADMINISTRADORA GENERAL DE FONDOS")).toBe(
      "BTG Pactual Chile",
    );
    expect(administradoraCorta(undefined)).toBeNull();
  });

  it("el menú marca Fondos en la galería y en cada fondo, y la tecla O lleva ahí", () => {
    expect(opcionDesdeRuta("/fondos")).toBe("fondos");
    expect(opcionDesdeRuta("/fondos/8142")).toBe("fondos");
    expect(opcionDesdeRuta("/chile")).toBe("chile");
    expect(opcionDesdeRuta("/fondosx")).toBeNull();
    const tecla = (key: string) =>
      seccionDesdeAtajo({
        key,
        ctrlKey: false,
        metaKey: false,
        altKey: false,
        shiftKey: false,
        repeat: false,
        defaultPrevented: false,
        target: null,
      });
    expect(tecla("o")).toBe("fondos");
  });
});
