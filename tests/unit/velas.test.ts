import { describe, expect, it } from "vitest";
import { velasAjustadas } from "@/lib/calculos/velas";
import { normalizarChartYahoo, type RespuestaChartYahoo } from "@/lib/providers/yahoo";

describe("velas", () => {
  it("ajusta apertura, máximo y mínimo con el mismo factor que el cierre", () => {
    const [vela] = velasAjustadas([
      {
        fecha: "2026-12-04",
        apertura: 100,
        maximo: 110,
        minimo: 95,
        cierre: 105,
        cierreAjustado: 84,
        volumen: 7,
      },
    ]);
    expect(vela).toEqual({
      fecha: "2026-12-04",
      apertura: 80,
      maximo: 88,
      minimo: 76,
      cierre: 84,
      volumen: 7,
      aproximada: false,
    });
  });

  it("un día armado con barras intradía queda solo con cierre", () => {
    const [vela] = velasAjustadas([
      { fecha: "2026-12-04", cierre: 50, cierreAjustado: 50, volumen: 3, aproximada: true },
    ]);
    expect(vela).toMatchObject({
      apertura: null,
      maximo: null,
      minimo: null,
      cierre: 50,
      aproximada: true,
    });
  });

  it("Yahoo: guarda la barra completa y descarta una incoherente", () => {
    const respuesta: RespuestaChartYahoo = {
      chart: {
        result: [
          {
            meta: { symbol: "SQM-B.SN", currency: "CLP", exchangeTimezoneName: "America/Santiago" },
            timestamp: [1796479200, 1796565600],
            indicators: {
              quote: [
                {
                  open: [100, 120],
                  high: [110, 119],
                  low: [95, 100],
                  close: [105, 118],
                  volume: [10, 20],
                },
              ],
            },
          },
        ],
        error: null,
      },
    };
    const [buena, mala] = normalizarChartYahoo(respuesta, "SQM-B.SN").sesiones;
    expect(buena).toMatchObject({ apertura: 100, maximo: 110, minimo: 95, cierre: 105 });
    // El máximo (119) queda bajo la apertura (120): se dibuja solo el cierre.
    expect(mala!.apertura).toBeUndefined();
    expect(mala!.cierre).toBe(118);
  });
});
