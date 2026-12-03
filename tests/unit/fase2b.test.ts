import { describe, expect, it } from "vitest";
import { INDICADORES_CHILE } from "@/config/indicadores";
import { fechaBaseCalendario } from "@/lib/calculos/fechas-base";
import { SECTORES_CHILE } from "@/config/universo-chile";
import { filasACsv } from "@/lib/csv";
import type { FilaVariacion } from "@/lib/datos/filas";
import { calcularIndicador } from "@/lib/datos/indicadores";
import { leerSector } from "@/lib/filtros";
import { formatearMomento, formatearPuntosBase } from "@/lib/format";
import { leerTablaUf, ufHasta } from "@/lib/providers/sii";
import type { SerieDiaria } from "@/lib/providers/tipos";
import { serie } from "./helpers/series";

describe("hora de actualización", () => {
  const ahora = Date.parse("2026-12-03T19:45:00Z"); // 16:45 en Santiago (UTC−3)

  it("dice hoy o ayer con la hora y el minuto", () => {
    expect(formatearMomento("2026-12-03T19:42:10Z", ahora)).toBe("hoy, 16:42");
    expect(formatearMomento("2026-12-02T20:00:00Z", ahora)).toBe("ayer, 17:00");
    expect(formatearMomento("2026-11-28T14:05:00Z", ahora)).toBe("28 nov, 11:05");
    expect(formatearMomento("2025-12-30T14:05:00Z", ahora)).toBe("30 dic 2025, 11:05");
  });

  it("usa el día de Chile, no el de UTC", () => {
    // 01:30 UTC del 4 dic = 22:30 del 3 dic en Santiago.
    expect(formatearMomento("2026-12-04T01:30:00Z", Date.parse("2026-12-04T02:00:00Z"))).toBe(
      "hoy, 22:30",
    );
  });
});

describe("periodos en días corridos (UF)", () => {
  it("resta días, meses y años, ajustando fin de mes", () => {
    expect(fechaBaseCalendario("2026-12-03", "1D")).toBe("2026-12-02");
    expect(fechaBaseCalendario("2026-12-03", "1S")).toBe("2026-11-26");
    expect(fechaBaseCalendario("2026-03-31", "1M")).toBe("2026-02-28");
    expect(fechaBaseCalendario("2026-12-03", "3M")).toBe("2026-09-03");
    expect(fechaBaseCalendario("2026-12-03", "YTD")).toBe("2025-12-31");
    expect(fechaBaseCalendario("2028-02-29", "1A")).toBe("2027-02-28");
  });
});

describe("UF del SII", () => {
  const html = `
    <div class='meses' id='mes_diciembre'><table><tbody>
      <tr><th colspan='6'><h2>Diciembre</h2></th></tr>
      <tr><th width='40'><strong>1</strong></th><td width='200'>41.446,78</td>
          <th width='40'><strong>11</strong></th><td width='200'></td></tr>
      <tr><th width='40'><strong>2</strong></th><td width='200'>41.453,67</td></tr>
      <tr><th width='40'><strong>3</strong></th><td width='200'>41.460,56</td></tr>
      <tr><th width='40'><strong>4</strong></th><td width='200'>41.467,45</td></tr>
    </tbody></table></div>
    <div class='meses' id='mes_noviembre'><table><tbody>
      <tr><th width='40'><strong>30</strong></th><td width='200'>41.440,00</td></tr>
      <tr><th width='40'><strong>29</strong></th><td width='200'>1,5</td></tr>
    </tbody></table></div>`;

  it("lee la tabla con formato chileno, ordena y descarta celdas vacías o absurdas", () => {
    const sesiones = leerTablaUf(html, 2026);
    expect(sesiones.map((s) => [s.fecha, s.cierre])).toEqual([
      ["2026-11-30", 41440],
      ["2026-12-01", 41446.78],
      ["2026-12-02", 41453.67],
      ["2026-12-03", 41460.56],
      ["2026-12-04", 41467.45],
    ]);
  });

  it("no muestra valores futuros ya fijados", () => {
    const uf: SerieDiaria = {
      simbolo: "UF",
      moneda: "CLP",
      zonaHoraria: "America/Santiago",
      sesiones: leerTablaUf(html, 2026),
      sesionesAproximadas: 0,
      ultimoPrecio: null,
      horaUltimoPrecio: null,
      consultadoEn: "2026-12-03T12:00:00Z",
    };
    const hoy = ufHasta(uf, "2026-12-03");
    expect(hoy.sesiones.at(-1)!.fecha).toBe("2026-12-03");
    expect(hoy.ultimoPrecio).toBe(41460.56);

    const tarjeta = calcularIndicador(
      INDICADORES_CHILE.find((i) => i.codigo === "uf")!,
      hoy,
      "1D",
    );
    expect(tarjeta.valor).toBe(41460.56);
    expect(tarjeta.variacion).toBeCloseTo(41460.56 / 41453.67 - 1, 10);
  });
});

describe("tasas en puntos base", () => {
  const tnx = INDICADORES_CHILE.find((i) => i.codigo === "tnx")!;
  const serieTasa: SerieDiaria = {
    simbolo: "^TNX",
    moneda: "USD",
    zonaHoraria: "America/New_York",
    sesiones: serie("2026-12-01", [4.95, 5.072]),
    sesionesAproximadas: 0,
    ultimoPrecio: 5.072,
    horaUltimoPrecio: "2026-12-02T19:17:15Z",
    consultadoEn: "2026-12-02T19:20:00Z",
  };

  it("el cambio de una tasa se mide en puntos base, no en porcentaje", () => {
    const t = calcularIndicador(tnx, serieTasa, "1D");
    expect(t.variacion).toBeNull();
    expect(t.cambioPuntosBase).toBe(12);
    expect(formatearPuntosBase(12)).toBe("+12 pb");
    expect(formatearPuntosBase(-3.4)).toBe("−3 pb");
  });

  it("muestra la hora solo si la cotización es del mismo día que el dato", () => {
    expect(calcularIndicador(tnx, serieTasa, "1D").hora).toBe("2026-12-02T19:17:15Z");
    const otroDia = { ...serieTasa, horaUltimoPrecio: "2026-12-04T15:00:00Z" };
    expect(calcularIndicador(tnx, otroDia, "1D").hora).toBeNull();
  });
});

describe("filtro por sector y CSV", () => {
  it("un sector desconocido equivale a todos", () => {
    expect(leerSector("Financiero", SECTORES_CHILE)).toBe("Financiero");
    expect(leerSector("Bitcoin", SECTORES_CHILE)).toBeNull();
    expect(leerSector(null, SECTORES_CHILE)).toBeNull();
  });

  it("el CSV usa ; y coma decimal, deja vacío lo que no hay y neutraliza fórmulas", () => {
    const fila = {
      ticker: "ENTEL",
      nombre: "=Entel; S.A.",
      sector: "Telecomunicaciones",
      precio: 4520.5,
      variacion: 0.0124,
      aproximada: true,
      sorpresa: null,
      volumenRelativo: 1.25,
      montoTransado: 1234567890,
      capitalizacion: null,
      pu: 9.87,
      dividendYield: 0.046,
      minimo52: null,
      maximo52: null,
      fechaBase: "2026-12-02",
      fechaFin: "2026-12-03",
    } as unknown as FilaVariacion;
    const [bom, ...resto] = filasACsv([fila], "1D", "CLP");
    expect(bom).toBe("﻿");
    const lineas = resto.join("").trim().split("\r\n");
    expect(lineas[0]).toContain("Variación % (1 día)");
    expect(lineas[1]).toBe(
      `ENTEL;"'=Entel; S.A.";Telecomunicaciones;4520,50;1,24;sí;;1,25;1234567890;;9,87;4,60;;;2026-12-02;2026-12-03`,
    );
  });
});
