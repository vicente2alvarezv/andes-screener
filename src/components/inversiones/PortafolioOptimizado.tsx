"use client";

import { Save } from "lucide-react";
import { useMemo, useState } from "react";
import {
  medir,
  optimizar,
  probarUltimoAño,
  type Cartera,
  type Medidas,
  type Objetivo,
} from "@/lib/calculos/analisis-inversiones";
import { topePorAccion } from "@/lib/calculos/cartera";
import { formatearFecha, formatearPorcentaje, formatearPrecio } from "@/lib/format";
import { crearPortafolio, LARGO_NOMBRE, type ClaveInversion } from "@/lib/inversiones";
import { cn } from "@/lib/utils";
import { GraficoPrueba } from "./GraficoPrueba";

const OBJETIVOS: Record<Objetivo, { nombre: string; texto: string }> = {
  propio: {
    nombre: "Menos riesgo propio",
    texto:
      "Busca la mezcla donde los problemas de una sola empresa pesan menos. Según el CAPM, ese es el riesgo que se puede sacar diversificando.",
  },
  variacion: {
    nombre: "Menos variación",
    texto: "Busca la mezcla que menos subió y bajó en total, sea por las empresas o por la bolsa.",
  },
  parejo: {
    nombre: "Riesgo parejo",
    texto: "Reparte para que cada acción aporte la misma cuota de riesgo. Ninguna manda.",
  },
};

const pct = (v: number) => formatearPorcentaje(v, 0);

const MEDIDAS: readonly [keyof Medidas, string][] = [
  ["variacion", "Variación al año"],
  ["propio", "Riesgo propio"],
  ["peorSemana", "Peor semana"],
  ["peorCaida", "Mayor caída"],
];

function Pesos({
  cartera,
  pesos,
  total,
  nombreDe,
}: {
  cartera: Cartera;
  pesos: readonly number[];
  total: number;
  nombreDe: (clave: string) => string;
}) {
  const maximo = Math.max(...pesos, ...cartera.actual);
  const barra = "h-2 rounded-r-sm transition-[width] duration-500 ease-suave";
  return (
    <ul aria-label="Cuánto de cada acción" className="flex flex-col gap-4">
      {cartera.claves.map((clave, i) => (
        <li key={clave}>
          <div className="flex items-baseline justify-between gap-3">
            <span className="truncate text-md font-medium text-text">{nombreDe(clave)}</span>
            <span className="shrink-0 text-md tabular-nums">
              <span className="text-text-muted">{pct(cartera.actual[i]!)}</span>
              <span className="mx-1.5 text-text-subtle">→</span>
              <span className="font-semibold text-text">{pct(pesos[i]!)}</span>
            </span>
          </div>
          <div aria-hidden="true" className="mt-1.5 flex flex-col gap-0.5">
            <span
              className={cn(barra, "bg-neutral")}
              style={{ width: `${(cartera.actual[i]! / maximo) * 100}%` }}
            />
            <span
              className={cn(barra, "bg-primary")}
              style={{ width: `${(pesos[i]! / maximo) * 100}%` }}
            />
          </div>
          {total > 0 && (
            <p className="mt-1 text-xs text-text-muted tabular-nums">
              Serían {formatearPrecio(total * pesos[i]!, "CLP", 0)}
            </p>
          )}
        </li>
      ))}
    </ul>
  );
}

/** Resultado de optimizar: pesos, riesgo antes y después, y una prueba con datos no vistos. */
export function PortafolioOptimizado({
  cartera,
  nombre,
  total,
  nombreDe,
}: {
  cartera: Cartera;
  nombre: string;
  total: number;
  nombreDe: (clave: string) => string;
}) {
  const [objetivo, setObjetivo] = useState<Objetivo>("propio");
  const { pesos, antes, despues, prueba } = useMemo(() => {
    const optimos = optimizar(cartera, objetivo);
    return {
      pesos: optimos,
      antes: medir(cartera, cartera.actual),
      despues: medir(cartera, optimos),
      prueba: probarUltimoAño(cartera, objetivo),
    };
  }, [cartera, objetivo]);
  const base = cartera.conMontos ? "Tu portafolio" : "Partes iguales";

  const guardar = () => {
    crearPortafolio(
      `${nombre.slice(0, LARGO_NOMBRE - 11)} optimizado`,
      cartera.claves.flatMap((clave, i) =>
        pesos[i]! >= 0.005
          ? [{ clave: clave as ClaveInversion, monto: Math.round(total * pesos[i]!) }]
          : [],
      ),
    );
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <section
      aria-labelledby="optimizado-titulo"
      className="rounded-xl border border-border-strong bg-surface p-4 md:p-6"
    >
      <h2 id="optimizado-titulo" className="text-xl font-semibold tracking-tight text-text">
        Portafolio optimizado
      </h2>
      <div
        role="group"
        aria-label="Qué buscar"
        className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 py-1 md:mx-0 md:px-0"
      >
        {(Object.keys(OBJETIVOS) as Objetivo[]).map((o) => (
          <button
            key={o}
            type="button"
            aria-pressed={o === objetivo}
            onClick={() => setObjetivo(o)}
            className={cn(
              "h-11 shrink-0 rounded-full border px-4 text-sm font-medium whitespace-nowrap transition-colors",
              o === objetivo
                ? "border-primary bg-accent-soft text-text"
                : "border-border-strong text-text-muted hover:bg-surface-2 hover:text-text",
            )}
          >
            {OBJETIVOS[o].nombre}
          </button>
        ))}
      </div>
      <p className="mt-2 max-w-2xl text-sm text-text-muted">{OBJETIVOS[objetivo].texto}</p>

      <div className="mt-6 grid items-start gap-x-12 gap-y-8 lg:grid-cols-2">
        <div className="flex flex-col gap-5">
          <p className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-text-muted">
            <span className="flex items-center gap-2">
              <span aria-hidden="true" className="h-2 w-5 rounded-r-sm bg-neutral" />
              {base}
            </span>
            <span className="flex items-center gap-2">
              <span aria-hidden="true" className="h-2 w-5 rounded-r-sm bg-primary" />
              Optimizado
            </span>
          </p>
          <Pesos cartera={cartera} pesos={pesos} total={total} nombreDe={nombreDe} />
          {objetivo !== "parejo" && (
            <p className="text-xs text-text-subtle">
              Máximo {pct(topePorAccion(cartera.claves.length))} por acción, para que no quede todo
              en una.
            </p>
          )}
          {total > 0 && (
            <button
              type="button"
              onClick={guardar}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-md border border-border-strong px-5 text-sm font-semibold text-text hover:bg-surface-2 md:self-start"
            >
              <Save aria-hidden="true" className="size-4" />
              Guardar como otro portafolio
            </button>
          )}
        </div>
        <div className="flex flex-col gap-8">
          <table className="w-full text-md tabular-nums">
            <caption className="sr-only">Riesgo antes y después de optimizar</caption>
            <thead>
              <tr className="border-b border-border text-right text-xs text-text-muted">
                <th scope="col" className="pb-2 text-left font-medium">
                  Desde {formatearFecha(cartera.fechas[0]!)}
                </th>
                <th scope="col" className="pb-2 pl-3 font-medium">
                  {base}
                </th>
                <th scope="col" className="pb-2 pl-3 font-medium">
                  Optimizado
                </th>
              </tr>
            </thead>
            <tbody>
              {MEDIDAS.map(([campo, titulo]) => (
                <tr key={campo} className="border-b border-border text-right last:border-b-0">
                  <th scope="row" className="py-2.5 text-left font-normal text-text">
                    {titulo}
                  </th>
                  <td className="py-2.5 pl-3 text-text-muted">
                    {formatearPorcentaje(antes[campo], 1)}
                  </td>
                  <td className="py-2.5 pl-3 font-semibold text-text">
                    {formatearPorcentaje(despues[campo], 1)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {prueba ? (
            <GraficoPrueba prueba={prueba} base={base} />
          ) : (
            <p className="text-sm text-text-muted">
              Para probar la mezcla con datos que no vio hacen falta dos años de historia en común.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
