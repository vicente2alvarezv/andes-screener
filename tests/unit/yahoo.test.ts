import { describe, expect, it } from "vitest";
import { ErrorFuente } from "@/lib/providers/tipos";
import { EsquemaChartYahoo, normalizarChartYahoo } from "@/lib/providers/yahoo";

// Respuesta sintética con la forma de Yahoo v8/chart (no son cotizaciones reales).
const ts = (iso: string) => Date.parse(iso) / 1000;
const respuesta = {
  chart: {
    result: [
      {
        meta: {
          symbol: "PRUEBA.SN",
          currency: "CLP",
          exchangeTimezoneName: "America/Santiago",
          regularMarketPrice: 105,
          regularMarketTime: ts("2026-12-03T15:00:00Z"),
        },
        timestamp: [
          ts("2026-12-01T12:30:00Z"),
          ts("2026-12-02T12:30:00Z"),
          ts("2026-12-02T15:00:00Z"),
          ts("2026-12-03T12:30:00Z"),
        ],
        indicators: {
          quote: [{ close: [100, null, 102, 105], volume: [1000, null, 2000, null] }],
          adjclose: [{ adjclose: [99, null, 101, 105] }],
        },
      },
    ],
    error: null,
  },
};

describe("normalizarChartYahoo", () => {
  const serie = normalizarChartYahoo(EsquemaChartYahoo.parse(respuesta), "PRUEBA.SN");

  it("usa la fecha de la sesión en la zona de la bolsa y una barra por fecha", () => {
    expect(serie.sesiones.map((s) => s.fecha)).toEqual(["2026-12-01", "2026-12-02", "2026-12-03"]);
  });

  it("descarta cierres nulos, usa el cierre ajustado y el volumen nulo es 0", () => {
    expect(serie.sesiones[1]).toEqual({
      fecha: "2026-12-02",
      cierre: 102,
      cierreAjustado: 101,
      volumen: 2000,
    });
    expect(serie.sesiones[2]!.volumen).toBe(0);
  });

  it("entrega el último precio y su hora", () => {
    expect(serie.ultimoPrecio).toBe(105);
    expect(serie.horaUltimoPrecio).toBe("2026-12-03T15:00:00.000Z");
  });

  it("un símbolo inexistente es un error de la fuente, no una serie vacía", () => {
    const error = { chart: { result: null, error: { code: "Not Found", description: "No data" } } };
    expect(() => normalizarChartYahoo(EsquemaChartYahoo.parse(error), "X.SN")).toThrow(ErrorFuente);
  });

  it("rechaza respuestas con forma inesperada", () => {
    expect(EsquemaChartYahoo.safeParse({ chart: { result: "x" } }).success).toBe(false);
  });
});
