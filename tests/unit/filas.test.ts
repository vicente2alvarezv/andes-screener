import { describe, expect, it } from "vitest";
import { UNIVERSO_CHILE } from "@/config/universo-chile";
import { calcularFila } from "@/lib/datos/filas";
import type { SerieDiaria } from "@/lib/providers/tipos";
import { serie } from "./helpers/series";

const empresa = UNIVERSO_CHILE[0]!;
const serieDiaria = (precios: number[]): SerieDiaria => ({
  simbolo: empresa.simboloYahoo,
  moneda: "CLP",
  zonaHoraria: "America/Santiago",
  sesiones: serie("2026-11-02", precios),
  sesionesAproximadas: 0,
  ultimoPrecio: precios.at(-1)!,
  horaUltimoPrecio: "2026-11-03T18:00:00.000Z",
  consultadoEn: "2026-11-03T18:02:00.000Z",
});
const enPesos = { origen: "CLP" as const, destino: "CLP" as const, tipos: null };

describe("calcularFila", () => {
  it("calcula la variación del periodo en la moneda nativa", () => {
    const fila = calcularFila(empresa, serieDiaria([100, 103]), "1D", enPesos);
    expect(fila.variacion).toBeCloseTo(0.03, 10);
    expect(fila.precio).toBe(103);
    expect(fila.motivo).toBeNull();
  });

  it("si la fuente falló, la fila queda sin datos y lo dice", () => {
    const fila = calcularFila(empresa, null, "1D", enPesos);
    expect(fila).toMatchObject({ variacion: null, precio: null, motivo: "fuente-no-disponible" });
  });

  it("sin historia suficiente informa el motivo y conserva el precio", () => {
    const fila = calcularFila(empresa, serieDiaria([100, 103]), "1A", enPesos);
    expect(fila).toMatchObject({ variacion: null, precio: 103, motivo: "historia-insuficiente" });
  });

  it("sin tipo de cambio no inventa una conversión", () => {
    const fila = calcularFila(empresa, serieDiaria([100, 103]), "1D", {
      origen: "CLP",
      destino: "UF",
      tipos: null,
    });
    expect(fila).toMatchObject({ variacion: null, motivo: "sin-tipo-de-cambio" });
  });

  it("con poca historia la sorpresa queda vacía en vez de estimarse", () => {
    const fila = calcularFila(empresa, serieDiaria([100, 103]), "1D", enPesos);
    expect(fila.sorpresa).toBeNull();
  });
});

describe("universo chileno", () => {
  it("tiene 31 emisores sin tickers repetidos", () => {
    expect(UNIVERSO_CHILE).toHaveLength(31);
    expect(new Set(UNIVERSO_CHILE.map((e) => e.ticker)).size).toBe(31);
  });
});
