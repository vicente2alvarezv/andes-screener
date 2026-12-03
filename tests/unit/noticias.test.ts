import { describe, expect, it } from "vitest";
import {
  agruparNoticias,
  detectarTemas,
  etiquetarEmpresas,
  seleccionarDestacadas,
  sonLaMismaNoticia,
  type Noticia,
} from "@/lib/calculos/noticias";
import { leerFeed } from "@/lib/providers/rss";

const AHORA = Date.parse("2026-12-03T20:00:00Z");
const hace = (horas: number) => new Date(AHORA - horas * 3_600_000).toISOString();
const nota = (
  id: string,
  titulo: string,
  fuente: string,
  horas: number,
  resumen = "",
): Noticia => ({
  id,
  titulo,
  enlace: `https://ejemplo.test/${id}`,
  fuente,
  publicadaEn: hace(horas),
  resumen,
});

describe("etiquetado de empresas", () => {
  it("reconoce los nombres con que la prensa nombra a cada empresa", () => {
    expect(etiquetarEmpresas("Subtel permite a Entel sumar 5G")).toEqual(["ENTEL"]);
    expect(etiquetarEmpresas("Falabella y Cencosud reportan ventas")).toEqual([
      "CENCOSUD",
      "FALABELLA",
    ]);
    expect(etiquetarEmpresas("SQM firma acuerdo con Codelco")).toEqual(["SQM-B"]);
  });

  it("es conservador con nombres ambiguos", () => {
    // "Santander" solo puede ser el grupo español; "Latam" puede ser Latinoamérica.
    expect(etiquetarEmpresas("Banco Santander gana en España")).toEqual([]);
    expect(etiquetarEmpresas("Inversión extranjera en Latam crece 4%")).toEqual([]);
    expect(etiquetarEmpresas("Latam transportó más pasajeros en noviembre")).toEqual(["LTM"]);
    expect(etiquetarEmpresas("Santander Chile eleva su utilidad")).toEqual(["BSANTANDER"]);
    // "Chile" a secas no es el Banco de Chile.
    expect(etiquetarEmpresas("Chile crece 2,5%")).toEqual([]);
  });

  it("detecta temas que suelen mover una acción, sin importar tildes", () => {
    expect(detectarTemas("Copec anuncia adquisición y reparto de dividendos")).toEqual([
      "dividendos",
      "compra, venta o fusión",
    ]);
    expect(detectarTemas("La CMF aplica multa a corredora")).toEqual(["regulador o tribunales"]);
  });
});

describe("agrupación de la misma noticia en varios medios", () => {
  it("une titulares que cuentan el mismo hecho", () => {
    expect(
      sonLaMismaNoticia(
        "SMA formula cinco cargos contra minera de BHP que está en cierre y arriesga multas por US$ 17,8 millones",
        "SMA formula cargos contra Cerro Colorado de BHP y gigante minera se expone a multas por US$ 18 millones",
      ),
    ).toBe(true);
    expect(
      sonLaMismaNoticia("Dólar cierra con fuerte alza", "IPSA cierra al alza sobre los 10.800"),
    ).toBe(false);
  });

  it("cuenta medios distintos y deja como principal la versión más reciente", () => {
    const grupos = agruparNoticias([
      nota("a", "Entel vende su filial en Perú a Millicom por US$ 900 millones", "df", 5),
      nota("b", "Entel concreta venta de su filial en Perú a Millicom", "pulso", 2),
      nota("a", "Entel vende su filial en Perú a Millicom por US$ 900 millones", "df", 5),
      nota("c", "Quiroz sostiene sus metas económicas", "pulso", 1),
    ]);
    expect(grupos).toHaveLength(2);
    const entel = grupos.find((g) => g.tickers.includes("ENTEL"))!;
    expect(entel.fuentes.sort()).toEqual(["df", "pulso"]);
    expect(entel.principal.id).toBe("b");
    expect(entel.primeraPublicacion).toBe(hace(5));
  });
});

describe("temas ambiguos", () => {
  it("'demanda' de mercado no es una demanda judicial", () => {
    expect(detectarTemas("La banca afina estrategia para captar la demanda hipotecaria")).toEqual(
      [],
    );
    expect(detectarTemas("Accionistas presentan demanda colectiva contra la firma")).toEqual([
      "regulador o tribunales",
    ]);
  });
});

describe("selección de las noticias destacadas", () => {
  const grupos = agruparNoticias([
    nota("1", "Quiroz sostiene sus metas económicas", "pulso", 0.5),
    nota("2", "Ripley abre tienda en Lima", "df", 30),
    nota("3", "CCU reporta caída en utilidades del trimestre", "df", 3),
    nota("4", "Colbún nombra nuevo gerente general", "pulso", 0.5),
    nota("5", "Falabella: noticia antigua", "df", 50),
  ]);

  it("solo entran noticias que mencionan empresas y dentro de la ventana de 36 horas", () => {
    const tickers = seleccionarDestacadas(grupos, new Map(), AHORA).flatMap((d) => d.tickers);
    expect(tickers).not.toContain("FALABELLA");
    expect(tickers.sort()).toEqual(["CCU", "COLBUN", "RIPLEY"]);
  });

  it("lo reciente y con tema relevante va primero, y se marca como nueva", () => {
    const destacadas = seleccionarDestacadas(grupos, new Map(), AHORA);
    expect(destacadas[0]!.tickers).toEqual(["COLBUN"]);
    expect(destacadas[0]!.nueva).toBe(true);
    expect(destacadas.at(-1)!.tickers).toEqual(["RIPLEY"]);
  });

  it("deja fuera los rankings que nombran a muchas empresas y no repite empresa", () => {
    const otros = agruparNoticias([
      nota("r", "Carteras recomendadas: Entel, Copec, Falabella, SQM y Cencosud", "df", 0.2),
      nota("e1", "Subtel autoriza a Entel a ofrecer datos móviles", "df", 0.3),
      nota("e2", "Entel suma servicio 5G tras luz verde de la FNE", "pulso", 0.4),
    ]);
    const destacadas = seleccionarDestacadas(otros, new Map(), AHORA);
    // e2 gana por el tema (FNE); e1 es otra nota de Entel y no ocupa un segundo lugar.
    expect(destacadas.map((d) => d.principal.id)).toEqual(["e2"]);
  });

  it("sube la noticia de una acción que se mueve fuera de lo común hoy", () => {
    const destacadas = seleccionarDestacadas(grupos, new Map([["CCU", -3.1]]), AHORA);
    expect(destacadas[0]!.tickers).toEqual(["CCU"]);
    expect(destacadas[0]!.moviendose).toEqual([{ ticker: "CCU", sorpresa: -3.1 }]);
  });
});

describe("lectura de RSS", () => {
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
  <rss version="2.0"><channel><title>Medio</title>
    <item>
      <title><![CDATA[Copec &amp; Arauco: resultados del trimestre]]></title>
      <link>http://www.medio.test/mercados/copec?utm_source=rss</link>
      <pubDate>Thu, 03 Dec 2026 19:15:09 GMT</pubDate>
      <description><![CDATA[<p>La <b>empresa</b> informó…</p>]]></description>
    </item>
    <item><title>Sin fecha</title><link>https://www.medio.test/x</link><pubDate>mañana</pubDate></item>
    <item><title>Sin enlace</title><pubDate>Thu, 03 Dec 2026 19:15:09 GMT</pubDate></item>
  </channel></rss>`;

  it("valida cada ítem, descarta los inválidos y limpia el HTML", () => {
    const notas = leerFeed(xml, "df");
    expect(notas).toHaveLength(1);
    expect(notas[0]).toMatchObject({
      id: "medio.test/mercados/copec",
      titulo: "Copec & Arauco: resultados del trimestre",
      enlace: "https://www.medio.test/mercados/copec?utm_source=rss",
      publicadaEn: "2026-12-03T19:15:09.000Z",
      resumen: "La empresa informó…",
    });
  });

  it("un feed con otra forma es un error de la fuente, no una lista vacía silenciosa", () => {
    expect(() => leerFeed("<html><body>caído</body></html>", "df")).toThrow(/formato/);
  });
});
