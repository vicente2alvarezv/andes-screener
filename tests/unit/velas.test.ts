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

  it("Santiago: una apertura pegada al mínimo o al máximo deja solo el cierre", () => {
    // SQM-B el 2026-11-09 según Yahoo: apertura 54325 = mínimo; la primera barra de 5 min abrió en 55706.
    const sesiones = [
      { fecha: "2026-11-09", apertura: 54325, maximo: 56380, minimo: 54325, cierre: 54795 },
      { fecha: "2026-11-27", apertura: 51736, maximo: 51736, minimo: 50154, cierre: 50730 },
      { fecha: "2026-12-07", apertura: 50000, maximo: 50099, minimo: 49021, cierre: 49271 },
    ].map((s) => ({ ...s, cierreAjustado: s.cierre, volumen: 1 }));
    const [pegadaAlMinimo, pegadaAlMaximo, normal] = velasAjustadas(sesiones, {
      descartarAperturaEnExtremo: true,
    });
    for (const vela of [pegadaAlMinimo, pegadaAlMaximo]) {
      expect(vela).toMatchObject({ apertura: null, maximo: null, minimo: null });
    }
    expect(pegadaAlMinimo!.cierre).toBe(54795);
    expect(normal).toMatchObject({ apertura: 50000, maximo: 50099, minimo: 49021 });
    // Sin la opción (EE.UU.), la vela queda completa.
    expect(velasAjustadas(sesiones)[0]!.apertura).toBe(54325);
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
