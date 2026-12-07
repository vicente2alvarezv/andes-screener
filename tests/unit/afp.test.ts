import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { armarSistema, serieSemanal, ultimaFechaComun } from "@/lib/calculos/afp";
import {
  leerCarteraAgregada,
  leerIndiceCarteras,
  leerNumeroChileno,
  leerRentabilidad,
  leerValoresCuota,
  TIPOS_FONDO,
  type CarteraAfp,
  type TipoFondo,
} from "@/lib/providers/sp-afp";

/** Extractos reales de la Superintendencia de Pensiones bajados el 2026-12-07. */
const fixture = (nombre: string, codificacion: BufferEncoding) =>
  readFileSync(join(__dirname, "fixtures", nombre), codificacion);

const cuotasA = () => leerValoresCuota(fixture("sp-cuota-a-2026-12.csv", "latin1"));
const rentabilidad = () => leerRentabilidad(fixture("sp-rentabilidad-2026-11.html", "latin1"));
const carteraA = () => leerCarteraAgregada(fixture("sp-cartera-afp-a-2026-10.html", "utf8"));

describe("leerNumeroChileno", () => {
  it("lee miles con punto, decimales con coma, signo y porcentaje", () => {
    expect(leerNumeroChileno("84.438,32")).toBe(84438.32);
    expect(leerNumeroChileno("-1,30%")).toBe(-1.3);
    expect(leerNumeroChileno("8894785466631")).toBe(8894785466631);
  });
  it("devuelve null para guiones y vacíos", () => {
    expect(leerNumeroChileno("-")).toBeNull();
    expect(leerNumeroChileno(" ")).toBeNull();
  });
});

describe("leerValoresCuota", () => {
  it("lee valor cuota y patrimonio de las 7 AFP", () => {
    const series = cuotasA();
    expect(series.size).toBe(7);
    expect(series.get("capital")![0]).toEqual({
      fecha: "2026-11-01",
      valorCuota: 95133.43,
      patrimonio: 8942993552895,
    });
  });
  it("salta los días que la SP aún no confirma para una AFP", () => {
    const series = cuotasA();
    expect(series.get("capital")!.at(-1)!.fecha).toBe("2026-12-03");
    expect(series.get("provida")!.at(-1)!.fecha).toBe("2026-12-06");
    expect(ultimaFechaComun(series)).toBe("2026-12-03");
  });
  it("falla si el archivo no trae el encabezado", () => {
    expect(() => leerValoresCuota("<!-- 0: Size --><!-- 00 -->")).toThrow(/encabezado/);
  });
});

describe("leerRentabilidad", () => {
  it("lee el mes, los rótulos y las cinco tablas", () => {
    const r = rentabilidad();
    expect(r.periodo).toBe("2026-11");
    expect(r.rotulos.mes).toBe("Nov 2026");
    expect(r.rotulos.doceMeses).toBe("Dic 2025-Nov 2026");
    expect(r.porFondo.A.capital).toEqual({
      mes: -1.3,
      año: 7.11,
      doceMeses: 7.31,
      promedioDesde2002: 5.8,
    });
    expect(r.porFondo.E.sistema.doceMeses).toBe(-8.89);
  });
  it("deja en null el promedio de las AFP que no existían en 2002", () => {
    expect(rentabilidad().porFondo.B.modelo.promedioDesde2002).toBeNull();
    expect(rentabilidad().porFondo.B.uno.promedioDesde2002).toBeNull();
  });
  it("ignora la columna extra del fondo C (promedio desde 1981)", () => {
    expect(rentabilidad().porFondo.C.capital.promedioDesde2002).toBe(4.03);
  });
});

describe("leerCarteraAgregada", () => {
  it("lee el fondo, la fecha y las clases de activo de cada AFP", () => {
    const { fondo, cartera } = carteraA();
    expect(fondo).toBe("A");
    expect(cartera.fecha).toBe("2026-10-30");
    expect(cartera.porAfp.capital).toEqual({
      totalMMUS: 9097.4,
      nacional: 15.35,
      extranjero: 84.65,
      rentaVariable: 80.42,
      rentaFija: 19.61,
      derivados: -2.32,
      otros: 2.29,
      nacionalVariable: 12.97,
      nacionalFija: 2.93,
      extranjeroVariable: 67.45,
      extranjeroFija: 16.68,
    });
  });
  it("trae también el total del sistema", () => {
    const total = carteraA().cartera.porAfp.total;
    expect(total.totalMMUS).toBe(45519.44);
    expect(total.rentaVariable).toBe(80.5);
  });
});

describe("leerIndiceCarteras", () => {
  it("encuentra los enlaces del cuadro 2 de los cinco fondos", () => {
    const enlaces = leerIndiceCarteras(fixture("sp-indice-carteras-2026-10.html", "latin1"))!;
    expect(Object.keys(enlaces)).toEqual(["A", "B", "C", "D", "E"]);
    expect(enlaces.A).toBe(
      "https://www.spensiones.cl/apps/carteras/genera_xsl_v2.0.php?param=QVRLQk1IRHpYZTE5aHYwRFJPa3U2bDZsTXBzdlZscHJaOVdYbllaWXY3RzVYR1YrTnViMS9RPT0=",
    );
  });
  it("devuelve null si el índice no trae el cuadro", () => {
    expect(leerIndiceCarteras("<html>Mes no publicado</html>")).toBeNull();
  });
});

describe("serieSemanal", () => {
  it("toma un punto cada 7 días hacia atrás desde el último", () => {
    const serie = cuotasA().get("capital")!;
    const semanal = serieSemanal(serie);
    expect(semanal.at(-1)!.fecha).toBe("2026-12-03");
    expect(semanal.at(-2)!.fecha).toBe("2026-11-26");
    expect(semanal[0]!.fecha).toBe("2026-11-05");
  });
});

describe("armarSistema", () => {
  it("junta las tres fuentes y suma el patrimonio en la fecha común", () => {
    const series = cuotasA();
    const cuotas = Object.fromEntries(
      TIPOS_FONDO.map((t) => [t, t === "A" ? series : null]),
    ) as Record<TipoFondo, typeof series | null>;
    const cartera = carteraA().cartera;
    const carteras = Object.fromEntries(TIPOS_FONDO.map((t) => [t, cartera])) as Record<
      TipoFondo,
      CarteraAfp
    >;
    const sistema = armarSistema(cuotas, rentabilidad(), carteras);
    const capital = sistema.afps.find((a) => a.id === "capital")!;
    expect(sistema.fechaComun.A).toBe("2026-12-03");
    expect(capital.fondos[0]!.patrimonioComun).toBe(8894785466631);
    // Sin los fondos B a E no hay total: no se inventa una suma parcial.
    expect(capital.patrimonio).toBeNull();
    expect(capital.fondos[0]!.rentabilidad!.doceMeses).toBe(7.31);
    expect(sistema.rentabilidad!.sistema.A.doceMeses).toBe(7.09);
    expect(sistema.cartera!.fecha).toBe("2026-10-30");
  });
  it("sigue funcionando sin rentabilidad ni cartera", () => {
    const series = cuotasA();
    const cuotas = Object.fromEntries(TIPOS_FONDO.map((t) => [t, series])) as Record<
      TipoFondo,
      typeof series
    >;
    const sistema = armarSistema(cuotas, null, null);
    expect(sistema.rentabilidad).toBeNull();
    expect(sistema.cartera).toBeNull();
    expect(sistema.afps[0]!.patrimonio).toBe(8894785466631 * 5);
  });
});
