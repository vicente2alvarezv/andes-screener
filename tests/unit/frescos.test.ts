import { describe, expect, it } from "vitest";
import { aplicarPreciosFrescos, variacionConPrecio } from "@/lib/datos/frescos";
import type { FilaVariacion } from "@/lib/datos/filas";
import type { RespuestaMercado } from "@/lib/datos/mercado";

/** Datos de prueba: solo los campos que importan aquí. */
function fila(
  ticker: string,
  precio: number | null,
  variacion: number | null,
  hora: string | null,
) {
  return {
    ticker,
    simbolo: ticker,
    precio,
    variacion,
    horaPrecio: hora,
  } as FilaVariacion;
}

function datos(filas: FilaVariacion[], moneda = "USD") {
  return {
    moneda,
    filas,
    hoy: filas.map(({ ticker, variacion }) => ({ ticker, variacion })),
    actualizadoEn: "2026-12-08T15:00:00.000Z",
    sinDatos: filas.filter((f) => f.variacion === null).length,
  } as unknown as Omit<RespuestaMercado, "generadoEn">;
}

const HORA = "2026-12-08T15:00:00.000Z";
const DESPUES = "2026-12-08T15:00:15.000Z";

describe("precios frescos", () => {
  it("recalcula la variación sobre la misma base", () => {
    // Base 100, precio 110 (+10%); llega 121: +21% sobre la misma base.
    expect(variacionConPrecio(0.1, 110, 121)).toBeCloseTo(0.21, 10);
    expect(variacionConPrecio(null, 110, 121)).toBeNull();
    expect(variacionConPrecio(0.1, null, 121)).toBeNull();
  });

  it("pone encima el precio más nuevo y actualiza la hora", () => {
    const base = datos([fila("AAPL", 110, 0.1, HORA), fila("MSFT", 50, 0, HORA)]);
    const r = aplicarPreciosFrescos(
      base,
      [{ simbolo: "AAPL", precio: 121, horaPrecio: DESPUES, estadoMercado: "REGULAR" }],
      "USD",
    );
    expect(r.filas[0]!.precio).toBe(121);
    expect(r.filas[0]!.variacion).toBeCloseTo(0.21, 10);
    expect(r.hoy[0]!.variacion).toBeCloseTo(0.21, 10);
    expect(r.filas[1]).toBe(base.filas[1]);
    expect(r.actualizadoEn).toBe(DESPUES);
  });

  it("nunca retrocede a un precio más antiguo ni usa precios vacíos", () => {
    const base = datos([fila("AAPL", 110, 0.1, DESPUES)]);
    const antiguo = { simbolo: "AAPL", precio: 90, horaPrecio: HORA, estadoMercado: "REGULAR" };
    const vacio = { simbolo: "AAPL", precio: null, horaPrecio: DESPUES, estadoMercado: null };
    expect(aplicarPreciosFrescos(base, [antiguo], "USD")).toBe(base);
    expect(aplicarPreciosFrescos(base, [vacio], "USD")).toBe(base);
  });

  it("con otra moneda deja el resultado como estaba", () => {
    const base = datos([fila("AAPL", 110, 0.1, HORA)], "CLP");
    const fresco = { simbolo: "AAPL", precio: 121, horaPrecio: DESPUES, estadoMercado: "REGULAR" };
    expect(aplicarPreciosFrescos(base, [fresco], "USD")).toBe(base);
  });
});
