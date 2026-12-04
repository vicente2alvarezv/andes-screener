import { describe, expect, it } from "vitest";
import { DEFINICIONES } from "@/config/definiciones";
import { buscarAcciones } from "@/lib/buscar-acciones";
import { indicePonderado, retornosEntre, viernesAnteriores } from "@/lib/datos/retornos-semanales";
import { alternarInversion, leerInversiones, leerMonto } from "@/lib/inversiones";

describe("lista guardada en el navegador", () => {
  it("descarta lo que no sea una inversión, sin botar el resto", () => {
    const crudo = JSON.stringify([
      { clave: "chile:FALABELLA", monto: 1000 },
      { clave: "marte:X" },
      3,
      null,
      { clave: "chile:" },
      { clave: "chile:FALABELLA" },
      { clave: "internacional:NVDA", monto: -5 },
    ]);
    expect(leerInversiones(crudo)).toEqual([
      { clave: "chile:FALABELLA", monto: 1000 },
      { clave: "internacional:NVDA", monto: null },
    ]);
    expect(leerInversiones("{roto")).toEqual([]);
    expect(leerInversiones('{"a":1}')).toEqual([]);
    expect(leerInversiones(null)).toEqual([]);
  });

  it("agrega y quita la misma acción", () => {
    const una = alternarInversion([], "internacional:AAPL");
    expect(una).toEqual([{ clave: "internacional:AAPL", monto: null }]);
    expect(alternarInversion(una, "internacional:AAPL")).toEqual([]);
  });

  it("lee montos con puntos de miles", () => {
    expect(leerMonto("1.500.000")).toBe(1_500_000);
    expect(leerMonto("$ 20")).toBe(20);
    expect(leerMonto("abc")).toBeNull();
    expect(leerMonto("0")).toBeNull();
  });

  it("ningún ticker se repite entre mercados: la ficha se abre por ticker", () => {
    const tickers = Object.values(DEFINICIONES).flatMap((d) => d.universo.map((e) => e.ticker));
    expect(new Set(tickers).size).toBe(tickers.length);
  });
});

describe("buscador", () => {
  const todas = Object.values(DEFINICIONES).flatMap((d) => d.universo);
  const primero = (texto: string) => buscarAcciones(todas, texto)[0]?.ticker;

  it("encuentra por nombre, símbolo o parte del nombre, sin tildes", () => {
    expect(primero("nvidia")).toBe("NVDA");
    expect(primero("Anthropic")).toBe("ANT");
    expect(primero("google")).toBe("GOOGL");
    expect(primero("aapl")).toBe("AAPL");
    expect(primero("itau")).toBe("ITAUCL");
    expect(buscarAcciones(todas, "banco").length).toBeGreaterThan(1);
  });

  it("no muestra nada si no hay texto o no calza", () => {
    expect(buscarAcciones(todas, "  ")).toEqual([]);
    expect(buscarAcciones(todas, "zzzz")).toEqual([]);
  });
});

describe("retornos semanales", () => {
  it("usa viernes ya terminados", () => {
    expect(viernesAnteriores("2026-12-04", 2)).toEqual(["2026-11-20", "2026-11-27"]);
    expect(viernesAnteriores("2026-12-05", 1)).toEqual(["2026-12-04"]);
  });

  it("una semana sin precio deja sin retorno esa semana y la siguiente", () => {
    const fechas = ["2026-11-06", "2026-11-13", "2026-11-20", "2026-11-27"];
    const puntos = [
      { fecha: "2026-11-05", valor: 100 },
      { fecha: "2026-11-13", valor: 110 },
      { fecha: "2026-11-27", valor: 120 },
    ];
    expect(retornosEntre(fechas, puntos)).toEqual([0.1, null, null]);
  });

  it("el índice pondera por tamaño e ignora las acciones sin dato", () => {
    expect(
      indicePonderado(
        [
          [0.1, null],
          [0.02, 0.03],
        ],
        [3, 1],
      ),
    ).toEqual([0.08, 0.03]);
  });
});
