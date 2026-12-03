import { describe, expect, it } from "vitest";
import { fechaEnZona } from "@/lib/providers/reparacion";

describe("fechaEnZona", () => {
  it("usa el día de cada zona aunque se alternen", () => {
    const t = Date.parse("2026-12-04T02:30:00Z") / 1000;
    expect(fechaEnZona(t, "America/Santiago")).toBe("2026-12-03");
    expect(fechaEnZona(t, "Europe/London")).toBe("2026-12-04");
    expect(fechaEnZona(t, "America/Santiago")).toBe("2026-12-03");
  });

  it("convierte las ~90.000 fechas de una carga sin demorar la página (D29)", () => {
    const inicio = performance.now();
    for (let i = 0; i < 90_000; i++) fechaEnZona(1_790_000_000 - i * 3600, "America/Santiago");
    // Toma ~80 ms; con un formateador nuevo por fecha pasaba de 4.000.
    expect(performance.now() - inicio).toBeLessThan(1500);
  });
});
