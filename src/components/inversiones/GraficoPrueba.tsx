"use client";

import { useState, type KeyboardEvent, type PointerEvent } from "react";
import type { Prueba } from "@/lib/calculos/analisis-inversiones";
import { marcasDeEje } from "@/lib/calculos/dolar";
import { formatearFecha, formatearPorcentaje, formatearVariacion } from "@/lib/format";

/** Cómo le fue en el último año a la mezcla elegida solo con datos anteriores. */
export function GraficoPrueba({ prueba, base }: { prueba: Prueba; base: string }) {
  const { fechas, actual, optimizado, medidas } = prueba;
  const [elegido, setElegido] = useState<number | null>(null);
  const ultimo = fechas.length - 1;
  const i = elegido ?? ultimo;
  const todos = [...actual, ...optimizado];
  const holgura = (Math.max(...todos) - Math.min(...todos)) * 0.06 || 0.01;
  const minimo = Math.min(...todos) - holgura;
  const maximo = Math.max(...todos) + holgura;
  const x = (k: number) => (k / ultimo) * 100;
  const y = (v: number) => (1 - (v - minimo) / (maximo - minimo)) * 100;
  const marcas = marcasDeEje(minimo * 100, maximo * 100).map((m) => m / 100);
  const series = [
    { nombre: base, valores: actual, linea: "text-neutral", punto: "bg-neutral" },
    { nombre: "Optimizado", valores: optimizado, linea: "text-primary", punto: "bg-primary" },
  ];

  const mover = (e: PointerEvent<HTMLDivElement>) => {
    const caja = e.currentTarget.getBoundingClientRect();
    const parte = (e.clientX - caja.left) / caja.width;
    setElegido(Math.max(0, Math.min(ultimo, Math.round(parte * ultimo))));
  };
  const teclado = (e: KeyboardEvent) => {
    const paso = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
    if (!paso) return;
    e.preventDefault();
    setElegido(Math.max(0, Math.min(ultimo, i + paso)));
  };

  return (
    <div>
      <h3 className="text-md font-semibold text-text">¿Habría funcionado?</h3>
      <p className="mt-1 text-sm text-text-muted">
        Prueba: se elige la mezcla solo con datos hasta el {formatearFecha(fechas[0]!)} y se mira
        qué pasó después. Mayor caída: {formatearPorcentaje(medidas.optimizado.peorCaida, 1)}{" "}
        optimizado, {formatearPorcentaje(medidas.actual.peorCaida, 1)} {base.toLowerCase()}.
      </p>
      <p
        aria-live="polite"
        className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-text-muted tabular-nums"
      >
        {series.map((s) => (
          <span key={s.nombre} className="flex items-center gap-2">
            <span aria-hidden="true" className={`h-0.5 w-4 ${s.punto}`} />
            {s.nombre}
            <span className="font-semibold text-text">{formatearVariacion(s.valores[i]!, 1)}</span>
          </span>
        ))}
        <span>{formatearFecha(fechas[i]!)}</span>
      </p>
      <div className="mt-2 flex h-48 gap-2">
        <div
          role="application"
          aria-label="Rendimiento en el último año. Usa las flechas para recorrer las fechas."
          tabIndex={0}
          className="relative min-w-0 flex-1 cursor-crosshair touch-pan-y rounded-sm outline-offset-4"
          onPointerMove={mover}
          onPointerDown={mover}
          onPointerLeave={() => setElegido(null)}
          onKeyDown={teclado}
          onBlur={() => setElegido(null)}
        >
          {marcas.map((m) => (
            <span
              key={m}
              aria-hidden="true"
              className={`absolute inset-x-0 h-px ${m === 0 ? "bg-border-strong" : "bg-border"}`}
              style={{ top: `${y(m)}%` }}
            />
          ))}
          <svg
            aria-hidden="true"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="absolute inset-0 size-full"
          >
            {series.map((s) => (
              <path
                key={s.nombre}
                d={`M${s.valores.map((v, k) => `${x(k).toFixed(2)},${y(v).toFixed(2)}`).join(" L")}`}
                className={s.linea}
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                strokeLinejoin="round"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
              />
            ))}
          </svg>
          {elegido !== null && (
            <span
              aria-hidden="true"
              className="absolute inset-y-0 w-px bg-border-strong"
              style={{ left: `${x(i)}%` }}
            />
          )}
          {series.map((s) => (
            <span
              key={s.nombre}
              aria-hidden="true"
              className={`absolute size-2.5 -translate-1/2 rounded-full ring-2 ring-surface ${s.punto}`}
              style={{ left: `${x(i)}%`, top: `${y(s.valores[i]!)}%` }}
            />
          ))}
        </div>
        <div aria-hidden="true" className="relative w-9 text-2xs text-text-subtle tabular-nums">
          {marcas.map((m) => (
            <span key={m} className="absolute -translate-y-1/2" style={{ top: `${y(m)}%` }}>
              {formatearPorcentaje(m, 0)}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
