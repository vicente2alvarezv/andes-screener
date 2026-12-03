import { describe, expect, it } from "vitest";
import { esMercadoId, mercadoDesdeRuta } from "@/config/mercados";

describe("mercadoDesdeRuta", () => {
  it("identifica el mercado por el primer segmento de la ruta", () => {
    expect(mercadoDesdeRuta("/chile")).toBe("chile");
    expect(mercadoDesdeRuta("/chile/SQM-B")).toBe("chile");
    expect(mercadoDesdeRuta("/internacional/AAPL")).toBe("internacional");
  });

  it("devuelve null fuera de las páginas de mercado", () => {
    expect(mercadoDesdeRuta("/")).toBeNull();
    expect(mercadoDesdeRuta("/acerca")).toBeNull();
    expect(mercadoDesdeRuta("/chilenos")).toBeNull();
    expect(mercadoDesdeRuta(null)).toBeNull();
  });
});

describe("esMercadoId", () => {
  it("solo acepta los mercados conocidos", () => {
    expect(esMercadoId("chile")).toBe(true);
    expect(esMercadoId("internacional")).toBe(true);
    expect(esMercadoId("Chile")).toBe(false);
    expect(esMercadoId(undefined)).toBe(false);
  });
});
