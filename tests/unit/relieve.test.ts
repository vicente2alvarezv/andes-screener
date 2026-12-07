import { describe, expect, it } from "vitest";
import { PERIODOS } from "@/config/periodos";
import { UNIVERSO_CHILE } from "@/config/universo-chile";
import { calcularPlato, type Pieza } from "@/lib/datos/relieve";
import type { SerieDiaria } from "@/lib/providers/tipos";
import { disponer } from "@/lib/relieve/disposicion";
import { agrupar, armarEscena, cambioDeGrupo } from "@/lib/relieve/escena";
import { alturaBloque, colorBloque } from "@/lib/relieve/escala";
import {
  avanzarResorte,
  CUARTO,
  cuartoDe,
  paradaAlSoltar,
  paradaCercana,
  usarRueda,
} from "@/lib/relieve/giro";
import { ajustarRotulo } from "@/lib/relieve/rotulos";
import { esquinaVisible, pellizcar, SIN_ZOOM, ZOOM_MAXIMO, zoomAlGirar } from "@/lib/relieve/zoom";
import { serie } from "./helpers/series";

const DESVIO = 0.2;

const pieza = (id: string, grupo: string, peso: number | null, cambio: number | null): Pieza => ({
  id,
  simbolo: id,
  nombre: id,
  breve: null,
  grupo,
  peso,
  variacion: PERIODOS.map(() => cambio),
  sorpresa: PERIODOS.map(() => null),
  seisMeses: null,
});

describe("giro del plato", () => {
  it("da la vuelta completa, hacia cualquiera de los dos lados", () => {
    expect([0, 1, 2, 3, 4].map((n) => cuartoDe(n * CUARTO))).toEqual([0, 1, 2, 3, 0]);
    expect(cuartoDe(-CUARTO)).toBe(3);
  });

  it("siempre descansa con una punta abajo, nunca derecho", () => {
    expect(paradaCercana(0.05, DESVIO)).toBeCloseTo(DESVIO);
    expect(paradaCercana(-0.05, DESVIO)).toBeCloseTo(-DESVIO);
  });

  it("un empujón suave pasa a la otra punta y uno fuerte gira más", () => {
    const suave = paradaAlSoltar(-DESVIO, 1.5, DESVIO);
    const fuerte = paradaAlSoltar(-DESVIO, 12, DESVIO);
    expect(suave).toBeGreaterThan(-DESVIO + 0.1);
    expect(fuerte).toBeGreaterThan(suave + CUARTO / 2);
  });

  it("frena en su parada sin pasarse", () => {
    let estado = { angulo: 0, velocidad: 0 };
    for (let i = 0; i < 180; i++) {
      estado = avanzarResorte(estado, 1, 1 / 60);
      expect(estado.angulo).toBeLessThanOrEqual(1.0001);
    }
    expect(estado.angulo).toBeCloseTo(1, 3);
  });
});

describe("rueda del mouse", () => {
  const abajo = { deltaX: 0, deltaY: 100, paginaArriba: true };

  it("gira el plato, pero termina soltando la página", () => {
    let gastado = 0;
    let vueltas = 0;
    for (; vueltas < 100; vueltas++) {
      const r = usarRueda(abajo, gastado);
      if (r.giro === 0) break;
      gastado = r.gastado;
    }
    expect(vueltas).toBeGreaterThan(5);
    expect(vueltas).toBeLessThan(20);
  });

  it("con la página ya desplazada no gira; de lado, siempre", () => {
    expect(usarRueda({ ...abajo, paginaArriba: false }, 0).giro).toBe(0);
    expect(usarRueda({ ...abajo, deltaX: 200, paginaArriba: false }, 0).giro).toBeGreaterThan(0);
  });
});

describe("zoom con dos dedos", () => {
  const zona = { x: 0, y: 0, ancho: 390, alto: 600 };
  const p = { x: 120, y: 300 };

  it("acerca hasta un tope y nunca aleja más que el plato completo", () => {
    expect(pellizcar(SIN_ZOOM, { factor: 0.5, antes: p, ahora: p }, zona).escala).toBe(1);
    expect(pellizcar(SIN_ZOOM, { factor: 9, antes: p, ahora: p }, zona).escala).toBe(ZOOM_MAXIMO);
  });

  it("lo que estaba entre los dedos sigue entre los dedos", () => {
    const antes = pellizcar(SIN_ZOOM, { factor: 2, antes: p, ahora: p }, zona);
    const ahora = { x: 150, y: 280 };
    const despues = pellizcar(antes, { factor: 1.3, antes: p, ahora }, zona);
    const bajo = (z: typeof antes, q: typeof p) => esquinaVisible(z).x + q.x / z.escala;
    expect(bajo(antes, p)).toBeCloseTo(p.x);
    expect(bajo(despues, ahora)).toBeCloseTo(p.x);
  });

  it("girar lo suelta de a poco, igual hacia los dos lados", () => {
    const pasos = [0, 0.2, 0.5, 0.8, 1].map((giro) => zoomAlGirar(3, giro));
    expect(pasos[0]).toBe(3);
    expect(pasos.at(-1)).toBe(1);
    expect([...pasos].sort((a, b) => b - a)).toEqual(pasos);
    expect(zoomAlGirar(3, -0.5)).toBe(zoomAlGirar(3, 0.5));
  });
});

describe("color y altura", () => {
  it("verde y alto si sube, rojo y bajo si baja", () => {
    const [r1, g1] = colorBloque(1);
    const [r2, g2] = colorBloque(-1);
    expect(g1).toBeGreaterThan(r1);
    expect(r2).toBeGreaterThan(g2);
    expect(alturaBloque(1)).toBeGreaterThan(alturaBloque(0));
    expect(alturaBloque(-1)).toBeLessThan(alturaBloque(0));
  });

  it("los textos blancos se leen sobre cualquier tono (contraste de texto grande, 3:1)", () => {
    const luz = (c: number) => {
      const s = c / 255;
      return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    };
    for (const p of [-1, -0.5, -0.06, 0, 0.06, 0.5, 1, null]) {
      const [r, g, b] = colorBloque(p);
      const luminancia = 0.2126 * luz(r) + 0.7152 * luz(g) + 0.0722 * luz(b);
      expect(1.05 / (luminancia + 0.05)).toBeGreaterThan(3);
    }
  });
});

describe("reparto de los bloques", () => {
  const piezas = [
    { id: "A", grupo: "Uno", peso: 100 },
    { id: "B", grupo: "Uno", peso: 10 },
    { id: "C", grupo: "Dos", peso: 50 },
  ];

  it("todos caben en el plato y más valor es más tamaño", () => {
    const { celdas, sectores } = disponer(piezas, 10, 8);
    expect(sectores.map((s) => s.nombre).sort()).toEqual(["Dos", "Uno"]);
    for (const c of celdas) {
      expect(c.x).toBeGreaterThanOrEqual(0);
      expect(c.y).toBeGreaterThanOrEqual(0);
      expect(c.x + c.ancho).toBeLessThanOrEqual(10);
      expect(c.y + c.alto).toBeLessThanOrEqual(8);
    }
    const area = (id: string) => {
      const c = celdas.find((x) => x.id === id)!;
      return c.ancho * c.alto;
    };
    expect(area("A")).toBeGreaterThan(area("C"));
    expect(area("C")).toBeGreaterThan(area("B"));
  });

  it("con un sector elegido quedan solo sus empresas", () => {
    expect(
      disponer(piezas, 10, 8, "Uno")
        .celdas.map((c) => c.id)
        .sort(),
    ).toEqual(["A", "B"]);
  });
});

describe("rótulos", () => {
  const medir = (texto: string) => texto.length * 0.6;
  const lineas = [
    { texto: "Banco de Chile", corto: "B. Chile", escala: 1, peso: 600 as const },
    { texto: "+1,24%", escala: 0.8, peso: 500 as const },
  ];

  it("usa el nombre corto, quita líneas y al final no escribe nada ilegible", () => {
    const textos = (ancho: number, alto: number) =>
      ajustarRotulo(ancho, alto, lineas, 30, 1, medir)?.lineas.map((l) => l.texto) ?? null;
    expect(textos(200, 100)).toEqual(["Banco de Chile", "+1,24%"]);
    expect(textos(60, 60)).toEqual(["B. Chile", "+1,24%"]);
    expect(textos(60, 14)).toEqual(["B. Chile"]);
    expect(textos(12, 12)).toBeNull();
  });
});

describe("escena", () => {
  const piezas = [
    pieza("A", "Uno", 300, 0.02),
    pieza("B", "Uno", 100, -0.02),
    pieza("C", "Dos", 50, null),
    pieza("D", "Dos", null, 0.5),
  ];

  it("el cambio de un sector es el promedio según tamaño, sin contar las que no tienen dato", () => {
    expect(cambioDeGrupo(piezas.slice(0, 2), "1D")).toBeCloseTo(0.01);
    expect(cambioDeGrupo(piezas.slice(2), "1D")).toBeNull();
  });

  it("sin dato se muestra «—» y sin capitalización no hay bloque", () => {
    const vista = { seccion: "chile", periodo: "1D", modo: "pct", grupo: null } as const;
    const escena = armarEscena(piezas, { ...vista, plano: false });
    expect(escena.piezas.map((p) => [p.id, p.cambio])).toEqual([
      ["A", "+2,00%"],
      ["B", "−2,00%"],
      ["C", "—"],
    ]);
    expect(agrupar(piezas).map((g) => g.nombre)).toEqual(["Uno", "Dos"]);
  });
});

describe("calcularPlato", () => {
  const empresa = UNIVERSO_CHILE[0]!;
  const datos: SerieDiaria = {
    simbolo: empresa.simboloYahoo,
    moneda: "CLP",
    zonaHoraria: "America/Santiago",
    sesiones: serie("2026-11-02", [100, 103]),
    sesionesAproximadas: 0,
    ultimoPrecio: 103,
    horaUltimoPrecio: "2026-11-03T18:00:00.000Z",
    consultadoEn: "2026-11-03T18:02:00.000Z",
  };

  it("trae todos los periodos de una vez y no inventa los que faltan", () => {
    const [p] = calcularPlato([empresa], [datos], new Map(), null).piezas;
    expect(p!.variacion[PERIODOS.indexOf("1D")]).toBeCloseTo(0.03, 10);
    expect(p!.variacion[PERIODOS.indexOf("1A")]).toBeNull();
    expect(p!.peso).toBeNull();
  });

  it("si la fuente falló, la empresa queda sin datos", () => {
    const { piezas, indice } = calcularPlato([empresa], [null], new Map(), null);
    expect(piezas[0]!.variacion.every((v) => v === null)).toBe(true);
    expect(indice).toBeNull();
  });
});
