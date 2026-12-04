import { describe, expect, it } from "vitest";
import { INDICADORES_CHILE } from "@/config/indicadores";
import { moverseFueraDeHorario, tarjetaTecnologica } from "@/lib/datos/futuros";
import { calcularIndicador } from "@/lib/datos/indicadores";
import { usarCierreIntradia } from "@/lib/providers/reparacion";
import { normalizarCotizacionYahoo } from "@/lib/providers/yahoo";
import { serie } from "./helpers/series";

const hora = (h: number) => new Date(Date.UTC(2026, 11, 3, h));

describe("cotización de Yahoo", () => {
  it("reconoce el dólar aunque llegue con otro símbolo", () => {
    expect(normalizarCotizacionYahoo({ symbol: "USDCLP=X" }).simbolo).toBe("CLP=X");
  });

  it("toma el precio fuera de horario solo si es posterior al último de la bolsa", () => {
    const base = { symbol: "AAPL", regularMarketPrice: 100, regularMarketTime: hora(21) };
    expect(
      normalizarCotizacionYahoo({ ...base, postMarketPrice: 102, postMarketTime: hora(22) })
        .fueraDeHorario,
    ).toEqual({ precio: 102, hora: hora(22).toISOString(), momento: "despues" });
    // El precio de antes de la apertura de ese mismo día ya es viejo.
    expect(
      normalizarCotizacionYahoo({ ...base, preMarketPrice: 98, preMarketTime: hora(13) })
        .fueraDeHorario,
    ).toBeNull();
  });
});

describe("acciones fuera de horario", () => {
  it("separa alzas y caídas, de la más fuerte a la más débil, sin las que no se movieron", () => {
    const empresas = ["A", "B", "C", "D"].map((t) => ({
      ticker: t,
      simboloYahoo: t,
      nombreCorto: t,
    }));
    const precios: Record<string, number> = { A: 101, B: 105, C: 97, D: 100 };
    const cotizaciones = new Map(
      Object.entries(precios).map(([simbolo, precio]) => [
        simbolo,
        normalizarCotizacionYahoo({
          symbol: simbolo,
          regularMarketPrice: 100,
          regularMarketTime: hora(21),
          postMarketPrice: precio,
          postMarketTime: hora(22),
        }),
      ]),
    );
    const { suben, bajan } = moverseFueraDeHorario(empresas, cotizaciones);
    expect(suben.map((f) => f.ticker)).toEqual(["B", "A"]);
    expect(bajan.map((f) => f.ticker)).toEqual(["C"]);
    expect(bajan[0]!.variacion).toBeCloseTo(-0.03, 10);
  });
});

describe("tecnológicas las 24 horas", () => {
  const nvidia = { ticker: "NVDA", nombreCorto: "Nvidia" };
  const cerrada = {
    symbol: "NVDA",
    regularMarketPrice: 150,
    regularMarketTime: hora(21),
    regularMarketPreviousClose: 120,
  };
  const precios = [
    { hora: hora(20).getTime(), precio: 149 },
    { hora: hora(22).getTime(), precio: 153 },
  ];

  it("con la bolsa cerrada compara el precio de fuera de horario con el último cierre", () => {
    const c = normalizarCotizacionYahoo({
      ...cerrada,
      postMarketPrice: 153,
      postMarketTime: hora(22),
    });
    const t = tarjetaTecnologica(nvidia, c, precios);
    expect(t.variacion).toBeCloseTo(0.02, 10);
    expect(t.trayectoria).toEqual([150, 153]);
  });

  it("con la bolsa abierta compara con el cierre anterior", () => {
    const t = tarjetaTecnologica(nvidia, normalizarCotizacionYahoo(cerrada), precios);
    expect(t.variacion).toBeCloseTo(0.25, 10);
    expect(t.trayectoria).toEqual([120, 149, 153]);
  });

  it("sin cotización no inventa un precio", () => {
    const t = tarjetaTecnologica(nvidia, undefined, null);
    expect([t.valor, t.variacion, t.trayectoria]).toEqual([null, null, null]);
    expect(t.motivo).not.toBeNull();
  });
});

describe("variación de 1 día de los indicadores", () => {
  const cobre = INDICADORES_CHILE.find((i) => i.codigo === "cobre")!;
  const datos = {
    simbolo: "HG=F",
    moneda: "USD",
    zonaHoraria: "America/New_York",
    sesiones: serie("2026-12-02", [5.589, 5.683]),
    sesionesAproximadas: 0,
    ultimoPrecio: 5.683,
    horaUltimoPrecio: null,
    consultadoEn: "2026-12-03T22:00:00.000Z",
  };

  it("usa el cierre anterior de la cotización y no el de la serie diaria", () => {
    expect(calcularIndicador(cobre, datos, "1D", 5.6705).variacion).toBeCloseTo(0.0022, 4);
    expect(calcularIndicador(cobre, datos, "1D").variacion).toBeCloseTo(0.0168, 4);
  });
});

describe("cierre de las monedas", () => {
  it("usa el último precio horario del día y conserva los días sin barras horarias", () => {
    const sesiones = serie("2026-12-02", [1027.24, 1029]);
    const corregida = usarCierreIntradia(
      sesiones,
      new Map([["2026-12-02", { cierre: 1020.73, volumen: 0 }]]),
    );
    expect(corregida.map((s) => s.cierreAjustado)).toEqual([1020.73, 1029]);
  });
});
