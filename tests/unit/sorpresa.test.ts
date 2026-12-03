import { describe, expect, it } from "vitest";
import { CONFIG_SORPRESA } from "@/config/sorpresa";
import { retornosLog } from "@/lib/calculos/retornos";
import { calcularSorpresa, clasificarSorpresa, volumenRelativo } from "@/lib/calculos/sorpresa";
import { desviacionEstandar } from "@/lib/calculos/volatilidad";
import { preciosDesdeRetornos, serie } from "./helpers/series";

// 60 retornos que alternan ±1 %: σ muestral conocida.
const alternados = Array.from({ length: 60 }, (_, i) => (i % 2 === 0 ? 0.01 : -0.01));
const sigma = 0.01 * Math.sqrt(60 / 59);

function serieConCola(cola: number[]) {
  return serie("2026-01-05", preciosDesdeRetornos([...alternados, ...cola]));
}

describe("calcularSorpresa", () => {
  it("mide el movimiento en σ de la propia acción", () => {
    const datos = serieConCola([0.03]);
    const r = calcularSorpresa(datos, { indiceBase: 60, indiceFin: 61 });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.sigmaDiaria).toBeCloseTo(sigma, 12);
    expect(r.z).toBeCloseTo(0.03 / sigma, 10);
  });

  it("escala con la raíz del número de sesiones", () => {
    const datos = serieConCola([0.01, 0.01, 0.01, 0.01]);
    const r = calcularSorpresa(datos, { indiceBase: 60, indiceFin: 64 });
    expect(r.ok && r.z).toBeCloseTo(0.04 / (sigma * 2), 10);
  });

  it("no cuenta los días sin transacciones y exige un mínimo de observaciones", () => {
    const datos = serieConCola([0.03]);
    for (let i = 10; i < 35; i++) datos[i]!.volumen = 0;
    const r = calcularSorpresa(datos, { indiceBase: 60, indiceFin: 61 });
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.motivo).toBe("datos-insuficientes");
  });

  it("sin volatilidad histórica no hay sorpresa", () => {
    const datos = serie("2026-01-05", [...Array<number>(61).fill(100), 103]);
    expect(calcularSorpresa(datos, { indiceBase: 60, indiceFin: 61 })).toEqual({
      ok: false,
      motivo: "sin-volatilidad",
    });
  });

  it("una acción que no transó en el periodo no tiene sorpresa", () => {
    const datos = serieConCola([0]);
    datos[61]!.volumen = 0;
    expect(calcularSorpresa(datos, { indiceBase: 60, indiceFin: 61 })).toEqual({
      ok: false,
      motivo: "sin-transacciones",
    });
  });

  it("la σ de prueba coincide con la definición de desviación muestral", () => {
    const retornos = retornosLog(preciosDesdeRetornos(alternados));
    expect(desviacionEstandar(retornos)).toBeCloseTo(sigma, 12);
  });
});

describe("clasificarSorpresa", () => {
  it("usa los umbrales de configuración en valor absoluto", () => {
    expect(clasificarSorpresa(0.99)).toBe("normal");
    expect(clasificarSorpresa(-1)).toBe("notable");
    expect(clasificarSorpresa(2.5)).toBe("inusual");
    expect(clasificarSorpresa(-3)).toBe("excepcional");
  });
});

describe("volumenRelativo", () => {
  it("un día se compara con el promedio de las sesiones anteriores", () => {
    const datos = serie("2026-01-05", Array<number>(25).fill(100));
    datos[24]!.volumen = 2500;
    const r = volumenRelativo(datos, { indiceBase: 23, indiceFin: 24 });
    expect(r).toBeCloseTo(2.5, 10);
  });

  it("un periodo compara su volumen diario promedio con el de las sesiones previas", () => {
    const datos = serie("2026-01-05", Array<number>(65).fill(100));
    for (let i = 61; i < 65; i++) datos[i]!.volumen = 3000;
    const r = volumenRelativo(datos, { indiceBase: 60, indiceFin: 64 });
    expect(r).toBeCloseTo(3, 10);
  });

  it("sin historia suficiente devuelve null", () => {
    const datos = serie("2026-01-05", Array<number>(10).fill(100));
    expect(volumenRelativo(datos, { indiceBase: 8, indiceFin: 9 })).toBeNull();
  });

  it("los parámetros vienen de la configuración", () => {
    expect(CONFIG_SORPRESA.volumenRelativo.ventanaDia).toBe(20);
  });
});
