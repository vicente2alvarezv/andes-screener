"use client";

import { useId, useMemo, useState } from "react";
import {
  curvaDesde,
  inicioPeriodo,
  type PeriodoGrafico,
  type PuntoAcumulado,
} from "@/lib/calculos/rentabilidad-fondo";
import type { DiaSerie, PeriodoRentabilidad } from "@/lib/providers/aafm";
import { formatearFecha, formatearVariacion } from "@/lib/format";
import { Variacion } from "@/components/mercado/Variacion";
import { Chips } from "./Chips";

const PERIODOS: { id: PeriodoGrafico; nombre: string; frase: string }[] = [
  { id: "mes", nombre: "Este mes", frase: "en lo que va del mes" },
  { id: "tresMeses", nombre: "3 meses", frase: "en 3 meses" },
  { id: "seisMeses", nombre: "6 meses", frase: "en 6 meses" },
  { id: "unAño", nombre: "1 año", frase: "en 1 año" },
];

const ANCHO = 600;
const ALTO = 180;
const MARGEN = 10;

function Grafico({ puntos }: { puntos: readonly PuntoAcumulado[] }) {
  const [elegido, setElegido] = useState<number | null>(null);
  const idDegradado = useId();
  const valores = puntos.map((p) => p.acumulado);
  const min = Math.min(0, ...valores);
  const max = Math.max(0, ...valores);
  const rango = max - min || 1;
  const x = (i: number) => (puntos.length === 1 ? ANCHO : (i / (puntos.length - 1)) * ANCHO);
  const y = (v: number) => MARGEN + ((max - v) / rango) * (ALTO - 2 * MARGEN);
  const linea = puntos.map((p, i) => `${i === 0 ? "M" : "L"}${x(i)},${y(p.acumulado)}`).join("");
  const area = `${linea}L${x(puntos.length - 1)},${y(0)}L0,${y(0)}Z`;
  const final = puntos.at(-1)!.acumulado;
  const color = final >= 0 ? "var(--positive)" : "var(--negative)";
  const indice = elegido ?? puntos.length - 1;
  const punto = puntos[indice]!;

  // Tocar o pasar el dedo muestra la rentabilidad acumulada hasta ese día.
  const elegirEn = (evento: React.PointerEvent<SVGSVGElement>) => {
    const caja = evento.currentTarget.getBoundingClientRect();
    const relativa = Math.min(1, Math.max(0, (evento.clientX - caja.left) / caja.width));
    setElegido(Math.round(relativa * (puntos.length - 1)));
  };

  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm text-text-muted tabular-nums" aria-live="polite">
        Hasta el <span className="text-text">{formatearFecha(punto.fecha)}</span>:{" "}
        <span className={punto.acumulado >= 0 ? "text-positive" : "text-negative"}>
          {formatearVariacion(punto.acumulado / 100)}
        </span>
      </p>
      <div className="relative">
        <svg
          viewBox={`0 0 ${ANCHO} ${ALTO}`}
          preserveAspectRatio="none"
          className="h-44 w-full touch-pan-y md:h-52"
          role="img"
          aria-label={`Rentabilidad acumulada desde el ${formatearFecha(puntos[0]!.fecha)}: ${formatearVariacion(final / 100)}`}
          onPointerMove={elegirEn}
          onPointerDown={elegirEn}
          onPointerLeave={() => setElegido(null)}
        >
          <defs>
            <linearGradient id={idDegradado} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={final >= 0 ? 0.28 : 0.04} />
              <stop offset="100%" stopColor={color} stopOpacity={final >= 0 ? 0.04 : 0.28} />
            </linearGradient>
          </defs>
          <path d={area} fill={`url(#${idDegradado})`} />
          <line
            x1={0}
            x2={ANCHO}
            y1={y(0)}
            y2={y(0)}
            stroke="var(--border-strong)"
            strokeDasharray="4 4"
            vectorEffect="non-scaling-stroke"
          />
          <path
            d={linea}
            fill="none"
            stroke={color}
            strokeWidth={2}
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
          {elegido !== null && (
            <line
              x1={x(indice)}
              x2={x(indice)}
              y1={0}
              y2={ALTO}
              stroke="var(--text-subtle)"
              vectorEffect="non-scaling-stroke"
            />
          )}
        </svg>
        {/* El punto va fuera del SVG estirado para que siga redondo. */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-surface"
          style={{
            left: `${(x(indice) / ANCHO) * 100}%`,
            top: `${(y(punto.acumulado) / ALTO) * 100}%`,
            background: color,
          }}
        />
      </div>
      <div className="flex justify-between text-2xs text-text-subtle tabular-nums">
        <span>{formatearFecha(puntos[0]!.fecha)}</span>
        <span>{formatearFecha(puntos.at(-1)!.fecha)}</span>
      </div>
    </div>
  );
}

/** Cuánto ha rentado de verdad el fondo (su valor cuota), con un gráfico por periodo. */
export function RentabilidadFondo({
  rentabilidad,
  dias,
  fecha,
  serie,
  moneda,
  pie,
}: {
  rentabilidad: Record<PeriodoRentabilidad, number | null>;
  dias: readonly DiaSerie[];
  /** Último día con datos. */
  fecha: string;
  serie: string;
  moneda: string;
  pie: React.ReactNode;
}) {
  const [periodo, setPeriodo] = useState<PeriodoGrafico>("unAño");
  const definicion = PERIODOS.find((p) => p.id === periodo)!;
  const curva = useMemo(
    () => curvaDesde(dias, inicioPeriodo(fecha, periodo)),
    [dias, fecha, periodo],
  );
  const oficial = rentabilidad[periodo];
  // Si el comparador no publica la cifra (serie nueva), se muestra la del gráfico solo si cubre
  // el periodo completo.
  const valor =
    oficial ??
    (!curva.incompleta && curva.puntos.length > 1 ? curva.puntos.at(-1)!.acumulado : null);
  const largos = [
    { nombre: "en 3 años", valor: rentabilidad.tresAños },
    { nombre: "en 5 años", valor: rentabilidad.cincoAños },
  ].filter((l) => l.valor !== null);

  return (
    <div className="flex flex-col gap-3">
      <Chips
        etiqueta="Periodo de la rentabilidad"
        opciones={PERIODOS}
        activo={periodo}
        onElegir={setPeriodo}
      />
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <Variacion valor={valor === null ? null : valor / 100} className="text-3xl font-semibold" />
        <span className="text-sm text-text-muted">
          rentó el fondo {definicion.frase} (serie {serie}
          {moneda === "USD" ? ", en dólares" : ""}), ya descontadas las comisiones
        </span>
      </div>
      {curva.puntos.length > 1 ? (
        <Grafico puntos={curva.puntos} />
      ) : (
        <p className="text-sm text-text-muted">Aún no hay días con datos en este periodo.</p>
      )}
      {curva.incompleta && curva.puntos.length > 0 && (
        <p className="text-xs text-text-subtle">
          La serie empezó después del inicio del periodo: el gráfico parte el{" "}
          {formatearFecha(curva.puntos[0]!.fecha)}.
        </p>
      )}
      {largos.length > 0 && (
        <p className="text-sm text-text-muted">
          {largos.map((l, i) => (
            <span key={l.nombre}>
              {i > 0 && " · "}
              <Variacion valor={l.valor! / 100} className="font-medium" /> {l.nombre}
            </span>
          ))}
        </p>
      )}
      <div className="text-xs text-text-subtle">{pie}</div>
    </div>
  );
}
