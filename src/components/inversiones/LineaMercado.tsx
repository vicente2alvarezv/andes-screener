"use client";

import { useMemo, useState, type PointerEvent } from "react";
import { Variacion } from "@/components/mercado/Variacion";
import { MERCADOS } from "@/config/mercados";
import {
  calcularCapm,
  type Capm,
  type RetornosSemanales,
} from "@/lib/calculos/analisis-inversiones";
import { marcasDeEje } from "@/lib/calculos/dolar";
import { ubicarEtiquetas } from "@/lib/calculos/etiquetas";
import { formatearNumero, formatearPorcentaje, formatearVariacion } from "@/lib/format";
import { cn } from "@/lib/utils";

interface Props {
  capm: Capm;
  nombreDe: (clave: string) => string;
}

/** Tamaño del gráfico en un celular chico: si los nombres caben ahí, caben en todos. */
const ANCHO = 230;
const ALTO = 256;
const ANCHO_LETRA = 7;

const LADO = {
  derecha: "top-1/2 left-full ml-1 -translate-y-1/2",
  izquierda: "top-1/2 right-full mr-1 -translate-y-1/2",
  arriba: "bottom-full left-1/2 -translate-x-1/2",
  abajo: "top-full left-1/2 -translate-x-1/2",
} as const;

function Grafico({ capm, nombreDe }: Props) {
  const [elegida, setElegida] = useState<string | null>(null);
  const { filas, tasa, bolsa } = capm;
  const betas = filas.map((f) => f.beta);
  const minX = Math.min(0, Math.min(...betas) * 1.2);
  const maxX = Math.max(1.25, ...betas) * 1.15;
  const linea = (beta: number) => tasa + beta * (bolsa - tasa);
  const alturas = [...filas.map((f) => f.rindio), linea(minX), linea(maxX), 0];
  const holgura = (Math.max(...alturas) - Math.min(...alturas)) * 0.08;
  const minY = Math.min(...alturas) - holgura;
  const maxY = Math.max(...alturas) + holgura;
  const x = (v: number) => ((v - minX) / (maxX - minX)) * 100;
  const y = (v: number) => (1 - (v - minY) / (maxY - minY)) * 100;
  const marcas = marcasDeEje(minY * 100, maxY * 100).map((m) => m / 100);
  const puntos = [
    { id: "bolsa", texto: "La bolsa", beta: 1, rindio: bolsa },
    ...filas.map((f) => ({ ...f, id: f.clave, texto: f.clave.split(":")[1]! })),
  ];
  const lados = ubicarEtiquetas(
    puntos.map((p) => ({
      x: (x(p.beta) / 100) * ANCHO,
      y: (y(p.rindio) / 100) * ALTO,
      ancho: p.texto.length * ANCHO_LETRA,
      // La bolsa siempre está sobre la línea, que sube hacia la derecha.
      preferido: p.id === "bolsa" ? ("abajo" as const) : undefined,
    })),
    ANCHO,
  );
  const fila = filas.find((f) => f.clave === elegida);

  const mover = (e: PointerEvent<HTMLDivElement>) => {
    const caja = e.currentTarget.getBoundingClientRect();
    const distancias = filas.map((f) =>
      Math.hypot(
        caja.left + (x(f.beta) / 100) * caja.width - e.clientX,
        caja.top + (y(f.rindio) / 100) * caja.height - e.clientY,
      ),
    );
    const menor = Math.min(...distancias);
    setElegida(menor < 60 ? filas[distancias.indexOf(menor)]!.clave : null);
  };

  return (
    <div>
      <p className="mt-1 min-h-10 text-sm text-text-muted">
        {fila
          ? `${nombreDe(fila.clave)} rindió ${formatearPorcentaje(fila.rindio, 0)} al año. A su riesgo le correspondía ${formatearPorcentaje(fila.segunCapm, 0)}.`
          : "Más arriba ganó más; más a la derecha se movió más que la bolsa. Toca un punto."}
      </p>
      <div className="mt-2 flex h-64 gap-2">
        {/* La tabla de al lado dice lo mismo para quien no ve el gráfico. */}
        <div
          aria-hidden="true"
          className="relative min-w-0 flex-1 touch-pan-y"
          onPointerMove={mover}
          onPointerDown={mover}
          onPointerLeave={(e) => e.pointerType === "mouse" && setElegida(null)}
        >
          {marcas.map((m) => (
            <span
              key={m}
              className={cn("absolute inset-x-0 h-px", m === 0 ? "bg-border-strong" : "bg-border")}
              style={{ top: `${y(m)}%` }}
            />
          ))}
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="absolute inset-0 size-full text-neutral"
          >
            <line
              x1={x(minX)}
              y1={y(linea(minX))}
              x2={x(maxX)}
              y2={y(linea(maxX))}
              stroke="currentColor"
              strokeWidth={2}
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          {puntos.map((p, i) => {
            const lado = lados[i];
            return (
              <span
                key={p.id}
                className="absolute size-3 -translate-1/2"
                style={{ left: `${x(p.beta)}%`, top: `${y(p.rindio)}%` }}
              >
                <span
                  className={cn(
                    "block size-full rounded-full ring-2 ring-surface transition-transform",
                    p.id === "bolsa" ? "bg-text" : "bg-primary",
                    p.id === elegida && "scale-150",
                  )}
                />
                {lado && (
                  <span
                    className={cn(
                      "absolute text-2xs font-medium whitespace-nowrap text-text",
                      LADO[lado],
                    )}
                  >
                    {p.texto}
                  </span>
                )}
              </span>
            );
          })}
        </div>
        <div aria-hidden="true" className="relative w-9 text-2xs text-text-subtle tabular-nums">
          {marcas.map((m) => (
            <span key={m} className="absolute -translate-y-1/2" style={{ top: `${y(m)}%` }}>
              {formatearPorcentaje(m, 0)}
            </span>
          ))}
        </div>
      </div>
      <div aria-hidden="true" className="mt-1.5 mr-11 text-2xs text-text-subtle">
        <div className="relative h-4 tabular-nums">
          {marcasDeEje(minX, maxX).map((m) => (
            <span key={m} className="absolute -translate-x-1/2" style={{ left: `${x(m)}%` }}>
              {formatearNumero(m, 2)}
            </span>
          ))}
        </div>
        <p className="text-center">Beta</p>
      </div>
    </div>
  );
}

function Tabla({ capm, nombreDe }: Props) {
  return (
    <table className="w-full text-sm tabular-nums">
      <caption className="sr-only">
        Lo que rindió cada acción al año y lo que le correspondía según el CAPM
      </caption>
      <thead>
        <tr className="border-b border-border text-right text-xs text-text-muted">
          <th scope="col" className="pb-2 text-left font-medium">
            Acción
          </th>
          <th scope="col" className="pb-2 pl-2 font-medium">
            Beta
          </th>
          <th scope="col" className="pb-2 pl-2 font-medium">
            Rindió
          </th>
          <th scope="col" className="pb-2 pl-2 font-medium">
            CAPM
          </th>
          <th scope="col" className="pb-2 pl-2 font-medium">
            Alfa
          </th>
        </tr>
      </thead>
      <tbody>
        {capm.filas.map((f) => (
          <tr key={f.clave} className="border-b border-border text-right last:border-b-0">
            <th scope="row" className="py-2.5 text-left font-medium text-text">
              {nombreDe(f.clave)}
            </th>
            <td className="py-2.5 pl-2">{formatearNumero(f.beta, 2, 2)}</td>
            <td className="py-2.5 pl-2">{formatearVariacion(f.rindio, 0)}</td>
            <td className="py-2.5 pl-2 text-text-muted">{formatearVariacion(f.segunCapm, 0)}</td>
            <td className="py-2.5 pl-2 font-medium">
              <Variacion valor={f.diferencia} decimales={0} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** CAPM con datos pasados: cada acción frente a la línea del mercado de su bolsa. */
export function LineaMercado({
  claves,
  datos,
  nombreDe,
}: {
  claves: readonly string[];
  datos: RetornosSemanales;
  nombreDe: (clave: string) => string;
}) {
  const mercados = useMemo(() => calcularCapm(claves, datos), [claves, datos]);
  const solo = mercados.length === 1;
  return (
    <section
      aria-labelledby="capm-titulo"
      className="rounded-xl border border-border bg-surface p-4 md:p-6"
    >
      <h2 id="capm-titulo" className="text-xl font-semibold tracking-tight text-text">
        Tus acciones frente al mercado (CAPM)
      </h2>
      <p className="mt-2 max-w-2xl text-sm text-text-muted">
        La línea muestra cuánto correspondía ganar según el riesgo. Sobre ella, la acción rindió más
        que eso; bajo ella, menos. Esa diferencia es el alfa.
      </p>
      <div className={cn("mt-6 grid gap-x-12 gap-y-10", !solo && "lg:grid-cols-2")}>
        {mercados.map((capm) => (
          <div
            key={capm.mercado}
            className={cn("grid content-start gap-x-12 gap-y-5", solo && "lg:grid-cols-2")}
          >
            <div className="min-w-0">
              <h3 className="text-md font-semibold text-text">{MERCADOS[capm.mercado].nombre}</h3>
              <Grafico capm={capm} nombreDe={nombreDe} />
            </div>
            <div className="min-w-0">
              <Tabla capm={capm} nombreDe={nombreDe} />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
