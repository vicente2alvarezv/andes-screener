import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  diaAnterior,
  diasDeSerie,
  elegirSerie,
  leerPagina,
  rentabilidadesDelDia,
  ultimoDiaCompleto,
  type SerieAafm,
} from "@/lib/providers/aafm";
import { curvaDesde, inicioPeriodo } from "@/lib/calculos/rentabilidad-fondo";

/** Extractos reales del reporte diario de la AAFM bajados el 2026-12-07. */
const json = (archivo: string): unknown =>
  JSON.parse(readFileSync(`tests/unit/fixtures/${archivo}`, "utf8"));

describe("último día completo de la AAFM", () => {
  // Caso real del 8 dic 2026: el lunes 7 venía con 7 fondos y el fin de semana, vacío.
  const porDia: Record<string, number> = {
    "2026-12-07": 7,
    "2026-12-06": 0,
    "2026-12-05": 0,
    "2026-12-04": 431,
  };
  const descargar = async (dia: string) => Array.from({ length: porDia[dia] ?? 0 }, (_, i) => i);

  it("cruza meses y años al ir al día anterior", () => {
    expect(diaAnterior("2026-12-01")).toBe("2026-11-30");
    expect(diaAnterior("2027-01-01")).toBe("2026-12-31");
  });

  it("si el último día vino a medias, usa el viernes completo", async () => {
    const pedidos: string[] = [];
    const completo = await ultimoDiaCompleto(
      "2026-12-07",
      (dia) => (pedidos.push(dia), descargar(dia)),
      300,
    );
    expect(completo?.fecha).toBe("2026-12-04");
    expect(completo?.fondos).toHaveLength(431);
    expect(pedidos).toEqual(["2026-12-07", "2026-12-06", "2026-12-05", "2026-12-04"]);
  });

  it("si el último día está completo, no pide otros", async () => {
    const pedidos: string[] = [];
    await ultimoDiaCompleto("2026-12-04", (dia) => (pedidos.push(dia), descargar(dia)), 300);
    expect(pedidos).toEqual(["2026-12-04"]);
  });

  it("devuelve null si ningún día de la ventana está completo, sin inventar datos", async () => {
    expect(await ultimoDiaCompleto("2026-12-07", descargar, 300, 3)).toBeNull();
  });
});

describe("reporte diario de la AAFM", () => {
  it("lee las 8 series de Security Gold del 6 de diciembre", () => {
    const { total, series } = leerPagina(json("aafm-reporte-gold.json"));
    expect(total).toBe(8);
    expect(series.map((s) => s.serie)).toContain("I-APV");
    expect(series.every((s) => s.run === 8118 && s.fecha === "2026-12-06")).toBe(true);
  });

  it("usa la serie A de Security Gold, no la APV, institucionales ni la de la propia AGF", () => {
    const [gold] = rentabilidadesDelDia(leerPagina(json("aafm-reporte-gold.json")).series);
    expect(gold).toMatchObject({
      run: "8118",
      serie: "A",
      idSerie: "c4a0ac23-d4a0-40cb-b055-df22da1a4759",
      moneda: "CLP",
    });
    expect(gold!.rentabilidad).toEqual({
      mes: 0,
      tresMeses: 1,
      seisMeses: 1.97,
      año: 5.48,
      unAño: 5.6,
      tresAños: 24.23,
      cincoAños: 48.7,
    });
  });

  it("sin serie A elige la común más antigua y descarta montos mínimos altos", () => {
    const base: SerieAafm = {
      run: 1,
      moneda_fondo: "CLP",
      serie: "",
      share_class_id: "00000000-0000-4000-8000-000000000000",
      series_start_date: null,
      series_end_date: null,
      serie_type: "General",
      monto_minimo: 0,
      fecha: "2026-12-06",
      rentabilidad_mtd: 1,
    };
    const serie = elegirSerie([
      { ...base, serie: "ALTO", monto_minimo: 800_000_000, series_start_date: "2001-01-01" },
      { ...base, serie: "B", series_start_date: "2010-01-01" },
      { ...base, serie: "C", series_start_date: "2005-01-01" },
      { ...base, serie: "S", serie_type: "Fondo Propio", series_start_date: "2000-01-01" },
      { ...base, serie: "APV", serie_type: "APV", series_start_date: "2000-01-01" },
      { ...base, serie: "D", series_end_date: "2020-01-01", series_start_date: "1999-01-01" },
    ]);
    expect(serie?.serie).toBe("C");
  });

  it("falla con una respuesta que no es la esperada", () => {
    expect(() => leerPagina({ error: "x" })).toThrow();
    expect(() => leerPagina({ count: 2, results: [{ run: "x" }, { run: "y" }] })).toThrow();
  });
});

describe("rentabilidad acumulada de una serie", () => {
  const dias = diasDeSerie(leerPagina(json("aafm-serie-gold-a.json")).series);

  it("ordena los días y encadena hasta reproducir la del mes que publica la AAFM", () => {
    expect(dias[0]!.fecha).toBe("2026-11-20");
    expect(dias.at(-1)!.fecha).toBe("2026-12-06");
    const curva = curvaDesde(dias, inicioPeriodo("2026-12-06", "mes"));
    expect(curva.incompleta).toBe(false);
    expect(curva.puntos[0]).toEqual({ fecha: "2026-11-30", acumulado: 0 });
    // La AAFM publica −0,0042 % para el mes de la serie A al 6 de diciembre.
    expect(curva.puntos.at(-1)!.acumulado).toBeCloseTo(-0.0042, 4);
  });

  it("cuenta cada reparto de dividendos una vez, como la AAFM (ETF del IPSA)", () => {
    // Repartió el 26 nov y el 2 dic. La rentabilidad diaria del reporte cuenta los repartos dos
    // veces; valor cuota más factor de reparto da el −1,0853 % oficial del mes.
    const etf = diasDeSerie(leerPagina(json("aafm-serie-etf-ipsa.json")).series);
    expect(etf.some((d) => d.factorReparto > 1)).toBe(true);
    const curva = curvaDesde(etf, inicioPeriodo("2026-12-06", "mes"));
    expect(curva.puntos.at(-1)!.acumulado).toBeCloseTo(-1.0853, 4);
  });

  it("si la serie empezó después, parte en su primer día y lo avisa", () => {
    const curva = curvaDesde(dias, "2026-11-01");
    expect(curva.incompleta).toBe(true);
    expect(curva.puntos[0]).toEqual({ fecha: "2026-11-20", acumulado: 0 });
  });

  it("cuenta los periodos hacia atrás desde la última fecha", () => {
    expect(inicioPeriodo("2026-12-06", "mes")).toBe("2026-11-30");
    expect(inicioPeriodo("2026-12-06", "tresMeses")).toBe("2026-09-06");
    expect(inicioPeriodo("2026-12-06", "unAño")).toBe("2025-12-06");
    expect(inicioPeriodo("2026-08-31", "seisMeses")).toBe("2026-02-28");
    expect(inicioPeriodo("2026-01-15", "mes")).toBe("2025-12-31");
  });
});
