import { describe, expect, it } from "vitest";
import { enlaceGoogle, enlaceYahoo } from "@/config/enlaces";
import { NOTICIAS } from "@/config/noticias";
import { SECTORES_USA, UNIVERSO_USA } from "@/config/universo-usa";
import { analizarDolar, marcasDeEje } from "@/lib/calculos/dolar";
import { agruparChicos, tamanoTexto } from "@/lib/calculos/heatmap";
import { etiquetarEmpresas } from "@/lib/calculos/noticias";
import { leerTablaDolar } from "@/lib/providers/sii";

describe("universo de EE.UU.", () => {
  it("son 100 empresas sin repetir, cada una con sector y bolsa", () => {
    expect(UNIVERSO_USA).toHaveLength(100);
    expect(new Set(UNIVERSO_USA.map((e) => e.ticker)).size).toBe(100);
    for (const e of UNIVERSO_USA) {
      expect(SECTORES_USA).toContain(e.sector);
      expect(e.bolsa).toMatch(/^(NASDAQ|NYSE)$/);
    }
  });

  it("enlaza a Yahoo siempre y a Google solo cuando la acción está ahí", () => {
    expect(enlaceYahoo("SQM-B.SN")).toBe("https://finance.yahoo.com/quote/SQM-B.SN/");
    expect(enlaceGoogle("BRK.B", "NYSE")).toBe("https://www.google.com/finance/quote/BRK.B:NYSE");
    expect(enlaceGoogle("ENTEL", null)).toBeNull();
  });

  it("un banco citado como analista no es noticia del banco", () => {
    const { alias } = NOTICIAS.internacional.reglas;
    expect(etiquetarEmpresas("Micron's stock is now a buy, Goldman Sachs says", alias)).toEqual([
      "MU",
    ]);
    expect(etiquetarEmpresas("Goldman Sachs earnings beat estimates", alias)).toEqual(["GS"]);
    expect(etiquetarEmpresas("New visa rules for students", alias)).toEqual([]);
    expect(etiquetarEmpresas("ADP says private payrolls rose", alias)).toEqual([]);
  });
});

describe("análisis del dólar", () => {
  const observado = Array.from({ length: 10 }, (_, i) => ({
    fecha: `2026-11-${String(i + 10)}`,
    valor: 1000 + (i % 2 === 0 ? 0 : 10),
  }));

  it("agrega el precio de mercado solo si es más reciente que el observado", () => {
    const a = analizarDolar(observado, { fecha: "2026-11-25", valor: 1100 })!;
    expect(a.terminaEnMercado).toBe(true);
    expect(a.variacion).toBeCloseTo(0.1, 10);
    expect(a.maximo).toEqual({ fecha: "2026-11-25", valor: 1100 });
    expect(a.movimientoTipico).toBe(10);

    const b = analizarDolar(observado, { fecha: "2026-11-19", valor: 1100 })!;
    expect(b.terminaEnMercado).toBe(false);
    expect(b.serie).toHaveLength(10);
  });

  it("con muy pocos datos no concluye nada", () => {
    expect(analizarDolar(observado.slice(0, 9), null)).toBeNull();
  });

  it("lee la tabla del SII (punto decimal) y descarta valores absurdos", () => {
    const html = `<div id='mes_noviembre'><table>
      <tr><th width='40'><strong>1</strong></th><td width='200'></td>
      <th width='40'><strong>11</strong></th><td width='200'>977.05</td></tr>
      <tr><th width='40'><strong>23</strong></th><td width='200'>1017.17</td>
      <th width='40'><strong>24</strong></th><td width='200'>1.01</td></tr></table></div>`;
    expect(leerTablaDolar(html, 2026).map((s) => [s.fecha, s.cierre])).toEqual([
      ["2026-11-11", 977.05],
      ["2026-11-23", 1017.17],
    ]);
  });

  it("el eje usa marcas redondas dentro del rango", () => {
    expect(marcasDeEje(917, 1053)).toEqual([950, 1000, 1050]);
    expect(marcasDeEje(5, 5)).toEqual([5]);
  });
});

describe("mapa de calor legible", () => {
  it("muestra valor si cabe, solo el ticker si no, girado en celdas angostas, o nada", () => {
    const en = (ancho: number, alto: number, ticker = "AAPL") =>
      tamanoTexto({ ancho, alto }, ticker, "+1,17%", 8, 20);
    expect(en(200, 100)).toMatchObject({ tamano: 20, conValor: true });
    expect(en(40, 16)).toMatchObject({ conValor: false, vertical: false });
    expect(en(18, 90, "CENCOSUD")).toMatchObject({ conValor: false, vertical: true });
    expect(en(8, 8)).toBeNull();
  });

  it("junta en 'Otros' los sectores diminutos, salvo que haya uno solo", () => {
    const e = (id: string, grupo: string, peso: number) => ({ id, grupo, peso });
    const grandes = [e("A", "Tecnología", 1000), e("B", "Salud", 500)];
    const dos = agruparChicos([...grandes, e("C", "Materiales", 3), e("D", "Servicios", 2)]);
    expect(dos.map((x) => x.grupo)).toEqual(["Tecnología", "Salud", "Otros", "Otros"]);
    const uno = agruparChicos([...grandes, e("C", "Materiales", 3)]);
    expect(uno.at(-1)!.grupo).toBe("Materiales");
  });
});
