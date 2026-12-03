import { describe, expect, it } from "vitest";
import { INDICADORES_CHILE } from "@/config/indicadores";
import { calcularLayout, colorCelda, intensidad } from "@/lib/calculos/heatmap";
import type { FilaVariacion } from "@/lib/datos/filas";
import { calcularIndicador } from "@/lib/datos/indicadores";
import { leerOrden, ordenarFilas } from "@/lib/orden";
import { completarConIntradia } from "@/lib/providers/reparacion";
import { serie } from "./helpers/series";

describe("color del mapa de calor", () => {
  it("se satura en el umbral del periodo", () => {
    expect(intensidad(0.015, 0.03)).toBeCloseTo(0.5);
    expect(intensidad(-0.09, 0.03)).toBe(-1);
    expect(intensidad(Number.NaN, 0.03)).toBe(0);
  });

  it("usa los tokens del tema y distingue 'sin dato' de 0 %", () => {
    expect(colorCelda(0.5)).toContain("var(--heat-pos) 50%");
    expect(colorCelda(-1)).toContain("var(--heat-neg) 100%");
    expect(colorCelda(null)).toBe("var(--heat-sin-dato)");
  });
});

describe("layout del treemap", () => {
  const entradas = [
    { id: "A", grupo: "Financiero", peso: 300 },
    { id: "B", grupo: "Financiero", peso: 100 },
    { id: "C", grupo: "Retail", peso: 200 },
    { id: "D", grupo: "Retail", peso: 0 },
  ];
  const layout = calcularLayout(entradas, 900, 500);

  it("agrupa por sector y deja fuera lo que no tiene tamaño", () => {
    expect(layout.grupos.map((g) => g.nombre).sort()).toEqual(["Financiero", "Retail"]);
    expect(layout.celdas.map((c) => c.id).sort()).toEqual(["A", "B", "C"]);
  });

  it("el área es proporcional a la capitalización", () => {
    const area = (id: string) => {
      const c = layout.celdas.find((x) => x.id === id)!;
      return c.ancho * c.alto;
    };
    expect(area("A") / area("B")).toBeGreaterThan(2.3);
    expect(area("A") / area("B")).toBeLessThan(3.7);
  });

  it("todas las celdas caben dentro del lienzo", () => {
    for (const c of layout.celdas) {
      expect(c.x).toBeGreaterThanOrEqual(0);
      expect(c.y + c.alto).toBeLessThanOrEqual(500);
      expect(c.x + c.ancho).toBeLessThanOrEqual(900);
    }
  });
});

describe("orden de la tabla", () => {
  const fila = (ticker: string, variacion: number | null) =>
    ({ ticker, variacion }) as unknown as FilaVariacion;
  const filas = [fila("A", 0.01), fila("B", null), fila("C", -0.02), fila("D", 0.05)];

  it("lee el orden de la URL y usa capitalización descendente por defecto", () => {
    expect(leerOrden("variacion_asc")).toEqual({ campo: "variacion", direccion: "asc" });
    expect(leerOrden("precio_hacia_arriba")).toEqual({
      campo: "capitalizacion",
      direccion: "desc",
    });
  });

  it("los valores ausentes van al final en ambas direcciones", () => {
    expect(ordenarFilas(filas, leerOrden("variacion_desc")).map((f) => f.ticker)).toEqual([
      "D",
      "A",
      "C",
      "B",
    ]);
    expect(ordenarFilas(filas, leerOrden("variacion_asc")).map((f) => f.ticker)).toEqual([
      "C",
      "A",
      "D",
      "B",
    ]);
  });
});

describe("indicadores", () => {
  const ipsa = INDICADORES_CHILE.find((i) => i.codigo === "ipsa")!;
  const sinFuente = {
    ...ipsa,
    codigo: "x",
    fuente: null,
    motivoSinFuente: "Sin fuente disponible: requiere clave.",
  };

  it("un indicador sin fuente lo dice y no muestra valor", () => {
    const t = calcularIndicador(sinFuente, null, "1D");
    expect(t.valor).toBeNull();
    expect(t.motivo).toMatch(/Sin fuente/);
  });

  it("si la fuente falla, la tarjeta no inventa un valor", () => {
    expect(calcularIndicador(ipsa, null, "1M")).toMatchObject({ valor: null, variacion: null });
  });

  it("sin historia suficiente muestra el valor pero no la variación", () => {
    const serieDiaria = {
      simbolo: "MXIPSAPC.SN",
      moneda: null,
      zonaHoraria: "America/Santiago",
      sesiones: serie("2026-09-01", [5000, 5100, 5200]),
      sesionesAproximadas: 0,
      ultimoPrecio: 5200,
      horaUltimoPrecio: null,
      consultadoEn: "2026-12-03T15:00:00.000Z",
    };
    const t = calcularIndicador(ipsa, serieDiaria, "1A");
    expect(t).toMatchObject({ valor: 5200, variacion: null });
    expect(t.motivo).toMatch(/historia/);
  });
});

describe("completarConIntradia", () => {
  it("agrega como aproximados los días que solo existen en datos intradía", () => {
    const diaria = serie("2026-12-03", [5420]);
    const intradia = new Map([
      ["2026-12-01", { cierre: 5400, volumen: 0 }],
      ["2026-12-02", { cierre: 5374, volumen: 0 }],
      ["2026-12-03", { cierre: 9999, volumen: 0 }],
    ]);
    const { sesiones, agregadas } = completarConIntradia(diaria, intradia);
    expect(agregadas).toBe(2);
    expect(sesiones.map((s) => [s.fecha, s.cierre, s.aproximada ?? false])).toEqual([
      ["2026-12-01", 5400, true],
      ["2026-12-02", 5374, true],
      ["2026-12-03", 5420, false],
    ]);
  });
});
