import { describe, expect, it } from "vitest";
import { hrefMercado, hrefPeriodo, leerPeriodo } from "@/lib/url-state";

const params = (query: string) => new URLSearchParams(query);

describe("leerPeriodo", () => {
  it("devuelve el periodo de la URL cuando es válido", () => {
    expect(leerPeriodo(params("periodo=1M"))).toBe("1M");
    expect(leerPeriodo(params("periodo=YTD"))).toBe("YTD");
  });

  it("usa 1D cuando falta o es inválido", () => {
    expect(leerPeriodo(params(""))).toBe("1D");
    expect(leerPeriodo(params("periodo=5A"))).toBe("1D");
    expect(leerPeriodo(params("periodo=1m"))).toBe("1D");
    expect(leerPeriodo(null)).toBe("1D");
  });
});

describe("hrefMercado", () => {
  it("conserva el periodo y la vista al cambiar de mercado", () => {
    expect(hrefMercado("internacional", params("periodo=1M&vista=tabla"))).toBe(
      "/internacional?periodo=1M&vista=tabla",
    );
  });

  it("descarta los filtros propios de cada mercado", () => {
    expect(hrefMercado("chile", params("periodo=3M&sector=Financiero&orden=variacion_desc"))).toBe(
      "/chile?periodo=3M",
    );
  });

  it("no escribe el periodo por defecto", () => {
    expect(hrefMercado("chile", params("periodo=1D"))).toBe("/chile");
    expect(hrefMercado("internacional", null)).toBe("/internacional");
  });
});

describe("hrefPeriodo", () => {
  it("cambia solo el periodo y mantiene los demás parámetros", () => {
    expect(hrefPeriodo("/chile", params("sector=Financiero&periodo=1S"), "YTD")).toBe(
      "/chile?sector=Financiero&periodo=YTD",
    );
  });

  it("quita el parámetro al volver a 1D", () => {
    expect(hrefPeriodo("/chile", params("periodo=1M&vista=tabla"), "1D")).toBe(
      "/chile?vista=tabla",
    );
    expect(hrefPeriodo("/internacional", null, "1D")).toBe("/internacional");
  });
});
