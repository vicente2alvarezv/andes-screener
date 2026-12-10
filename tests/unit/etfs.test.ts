import { describe, expect, it } from "vitest";
import { DEFINICIONES } from "@/config/definiciones";
import { CATEGORIAS_ETF, descripcionPalanca, ETFS_USA } from "@/config/etfs-usa";
import { UNIVERSO_USA } from "@/config/universo-usa";
import { ajustarRepartoPendiente } from "@/lib/datos/filas";

describe("ETF de EE.UU.", () => {
  it("son 67, sin repetir y sin chocar con las acciones", () => {
    const tickers = ETFS_USA.map((e) => e.ticker);
    expect(tickers).toHaveLength(67);
    expect(new Set(tickers).size).toBe(tickers.length);
    const acciones = new Set(UNIVERSO_USA.map((e) => e.ticker));
    expect(tickers.filter((t) => acciones.has(t))).toEqual([]);
  });

  it("cada uno dice qué sigue, en qué categoría va y que es ETF", () => {
    for (const etf of ETFS_USA) {
      expect(etf.tipo).toBe("etf");
      expect(etf.descripcion?.length).toBeGreaterThan(20);
      expect(CATEGORIAS_ETF).toContain(etf.sector);
    }
  });

  it("están en el universo de EE.UU. que leen la API y Cumbre, después de las acciones", () => {
    const universo = DEFINICIONES.internacional.universo;
    expect(universo).toHaveLength(UNIVERSO_USA.length + ETFS_USA.length);
    expect(universo.at(-1)?.tipo).toBe("etf");
    expect(universo.find((e) => e.ticker === "NVDL")?.nombreCorto).toMatch(/Nvidia 2x Long/);
  });

  it("describe los apalancados e inversos sin consejos", () => {
    expect(descripcionPalanca([2, "Nvidia"])).toBe(
      "Busca el doble del movimiento diario de Nvidia; en varios días puede alejarse del doble.",
    );
    expect(descripcionPalanca([3, "el S&P 500"])).toMatch(/el triple .* alejarse del triple\.$/);
    expect(descripcionPalanca([-3, "el Nasdaq 100"])).toMatch(
      /^Busca el triple del movimiento diario del Nasdaq 100, pero al revés: sube cuando baja/,
    );
  });
});

describe("reparto que Yahoo aún no ajusta en la historia", () => {
  // Caso real de AAPU el 10 dic 2026: la historia dice 48,26 ayer; la cotización, 41,33.
  const sesion = (fecha: string, cierre: number) => ({
    fecha,
    cierre,
    cierreAjustado: cierre,
    volumen: 1,
  });
  const historia = [
    sesion("2026-12-08", 48.69),
    sesion("2026-12-09", 48.26),
    sesion("2026-12-10", 38.8),
  ];

  it("lleva los cierres anteriores al reparto y la variación del día queda en −6,1 %", () => {
    const ajustada = ajustarRepartoPendiente(historia, 41.33031);
    const [, ayer, hoy] = ajustada;
    expect(ayer!.cierreAjustado).toBeCloseTo(41.33031, 4);
    expect(hoy!.cierreAjustado).toBe(38.8);
    expect(hoy!.cierreAjustado / ayer!.cierreAjustado - 1).toBeCloseTo(-0.0612, 3);
    // El precio tal como se transó no cambia.
    expect(ayer!.cierre).toBe(48.26);
  });

  it("no toca nada si coinciden, antes de la apertura o sin cotización", () => {
    expect(ajustarRepartoPendiente(historia, 48.26)).toBe(historia);
    expect(ajustarRepartoPendiente(historia, 38.8)).toBe(historia);
    expect(ajustarRepartoPendiente(historia, null)).toBe(historia);
  });
});
