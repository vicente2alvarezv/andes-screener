"use client";

import { useState, type KeyboardEvent, type PointerEvent } from "react";
import { marcasDeEje } from "@/lib/calculos/dolar";
import { formatearFecha, formatearNumero, formatearPrecio } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { MonedaNativa, Punto } from "@/types/mercado";

interface GraficoLineaProps {
  puntos: readonly Punto[];
  moneda: MonedaNativa;
  /** Qué muestra el gráfico, para lectores de pantalla. */
  etiqueta: string;
  /** Nota del último punto en el recuadro (por ejemplo, "precio de mercado"). */
  notaUltimo?: string;
  className?: string;
}

/**
 * Línea de una sola serie. La línea es SVG estirado y los textos son HTML, así que se leen igual en
 * celular y en computador. Al pasar el dedo, el mouse o las flechas muestra el valor de cada fecha.
 */
export function GraficoLinea({
  puntos,
  moneda,
  etiqueta,
  notaUltimo,
  className,
}: GraficoLineaProps) {
  const [activo, setActivo] = useState<number | null>(null);
  if (puntos.length < 2) return null;

  const valores = puntos.map((p) => p.valor);
  const holgura = (Math.max(...valores) - Math.min(...valores)) * 0.08 || 1;
  const minimo = Math.min(...valores) - holgura;
  const maximo = Math.max(...valores) + holgura;
  const inicio = Date.parse(puntos[0]!.fecha);
  const duracion = Date.parse(puntos.at(-1)!.fecha) - inicio || 1;
  const x = (p: Punto) => ((Date.parse(p.fecha) - inicio) / duracion) * 100;
  const y = (valor: number) => (1 - (valor - minimo) / (maximo - minimo)) * 100;
  const linea = puntos.map((p) => `${x(p).toFixed(2)},${y(p.valor).toFixed(2)}`).join(" L");
  const marcas = marcasDeEje(minimo, maximo);
  const decimalesEje = marcas.every(Number.isInteger) ? 0 : 2;
  const fechas = [0, 1, 2, 3].map((i) =>
    new Date(inicio + (duracion * i) / 3).toISOString().slice(0, 10),
  );
  const punto = puntos[activo ?? puntos.length - 1]!;

  const mover = (e: PointerEvent<HTMLDivElement>) => {
    const caja = e.currentTarget.getBoundingClientRect();
    const objetivo = ((e.clientX - caja.left) / caja.width) * 100;
    let cercano = 0;
    puntos.forEach((p, i) => {
      if (Math.abs(x(p) - objetivo) < Math.abs(x(puntos[cercano]!) - objetivo)) cercano = i;
    });
    setActivo(cercano);
  };
  const teclado = (e: KeyboardEvent) => {
    const paso = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
    if (!paso) return;
    e.preventDefault();
    const actual = activo ?? puntos.length - 1;
    setActivo(Math.max(0, Math.min(puntos.length - 1, actual + paso)));
  };

  return (
    <div className={cn("flex min-w-0 flex-col", className)}>
      <p className="mb-2 text-xs text-text-muted" aria-live="polite">
        <span className="font-semibold text-text tabular-nums">
          {formatearPrecio(punto.valor, moneda)}
        </span>{" "}
        · {formatearFecha(punto.fecha)}
        {notaUltimo && punto === puntos.at(-1) && ` · ${notaUltimo}`}
      </p>
      <div className="flex h-52 gap-2 sm:h-60">
        <div
          role="application"
          aria-label={`${etiqueta}. Usa las flechas para recorrer las fechas.`}
          tabIndex={0}
          className="relative min-w-0 flex-1 cursor-crosshair touch-pan-y rounded-sm outline-offset-4"
          onPointerMove={mover}
          onPointerDown={mover}
          onPointerLeave={() => setActivo(null)}
          onKeyDown={teclado}
          onBlur={() => setActivo(null)}
        >
          {marcas.map((m) => (
            <span
              key={m}
              aria-hidden="true"
              className="absolute inset-x-0 h-px bg-border"
              style={{ top: `${y(m)}%` }}
            />
          ))}
          <svg
            aria-hidden="true"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="absolute inset-0 size-full text-primary"
          >
            <path d={`M${linea} L100,100 L0,100 Z`} fill="currentColor" opacity={0.1} />
            <path
              d={`M${linea}`}
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          {activo !== null && (
            <span
              aria-hidden="true"
              className="absolute inset-y-0 w-px bg-border-strong"
              style={{ left: `${x(punto)}%` }}
            />
          )}
          <span
            aria-hidden="true"
            className="absolute size-2.5 -translate-1/2 rounded-full bg-primary ring-2 ring-surface"
            style={{ left: `${x(punto)}%`, top: `${y(punto.valor)}%` }}
          />
        </div>
        <div aria-hidden="true" className="relative w-10 text-2xs text-text-subtle tabular-nums">
          {marcas.map((m) => (
            <span key={m} className="absolute -translate-y-1/2" style={{ top: `${y(m)}%` }}>
              {formatearNumero(m, decimalesEje, decimalesEje)}
            </span>
          ))}
        </div>
      </div>
      <div
        aria-hidden="true"
        className="mt-2 mr-12 flex justify-between text-2xs text-text-subtle tabular-nums"
      >
        {fechas.map((f) => (
          <span key={f}>{formatearFecha(f).replace(/ \d{4}$/, "")}</span>
        ))}
      </div>
    </div>
  );
}
