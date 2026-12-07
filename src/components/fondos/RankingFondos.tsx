"use client";

import Link from "next/link";
import { useState } from "react";
import { CATEGORIAS_FONDO, type CategoriaFondo } from "@/lib/calculos/fondos";
import type { PeriodoRentabilidad } from "@/lib/providers/aafm";
import { cn } from "@/lib/utils";
import { Variacion } from "@/components/mercado/Variacion";
import { Chips } from "./Chips";

export interface FilaRanking {
  run: string;
  nombre: string;
  administradora: string | null;
  categoria: CategoriaFondo;
  serie: string;
  moneda: string;
  rentabilidad: Record<PeriodoRentabilidad, number | null>;
}

type PeriodoRanking = Extract<PeriodoRentabilidad, "mes" | "tresMeses" | "seisMeses" | "unAño">;

const PERIODOS: { id: PeriodoRanking; nombre: string; frase: string }[] = [
  { id: "mes", nombre: "Este mes", frase: "en lo que va del mes" },
  { id: "tresMeses", nombre: "3 meses", frase: "en 3 meses" },
  { id: "seisMeses", nombre: "6 meses", frase: "en 6 meses" },
  { id: "unAño", nombre: "1 año", frase: "en 1 año" },
];

type Grupo = CategoriaFondo | "todos";
const GRUPOS: { id: Grupo; nombre: string }[] = [
  { id: "todos", nombre: "Todos" },
  ...CATEGORIAS_FONDO,
];
const CANTIDAD = 10;
/** En celular se ven los 3 del podio y 2 más, hasta tocar "Ver los 10". */
const VISIBLES_CELULAR = 5;

const detalle = (f: FilaRanking) =>
  [f.administradora, `serie ${f.serie}`, f.moneda === "USD" ? "en dólares" : null]
    .filter(Boolean)
    .join(" · ");

function Podio({
  fila,
  puesto,
  periodo,
}: {
  fila: FilaRanking;
  puesto: number;
  periodo: PeriodoRanking;
}) {
  const valor = fila.rentabilidad[periodo]! / 100;
  return (
    <li className={cn(puesto === 1 && "col-span-2 md:col-span-1")}>
      <Link
        href={`/fondos/${fila.run}`}
        className={cn(
          "relative flex h-full flex-col gap-2 overflow-hidden rounded-lg border p-4 transition-colors duration-150 hover:border-border-strong",
          puesto === 1 ? "border-positive/40" : "border-border",
        )}
        style={{
          background:
            puesto === 1
              ? "linear-gradient(160deg, color-mix(in oklab, var(--positive) 16%, var(--surface-2)), var(--surface))"
              : "var(--surface-2)",
        }}
      >
        <span className="flex items-center justify-between gap-3">
          <span
            className={cn(
              "grid size-8 shrink-0 place-items-center rounded-full border text-sm font-semibold tabular-nums",
              puesto === 1
                ? "border-positive text-positive"
                : "border-border-strong text-text-muted",
            )}
          >
            {puesto}
          </span>
          {fila.moneda === "USD" && (
            <span className="text-2xs tracking-wide text-text-subtle uppercase">USD</span>
          )}
        </span>
        <Variacion
          valor={valor}
          className={cn("font-semibold", puesto === 1 ? "text-4xl md:text-3xl" : "text-2xl")}
        />
        <span className="line-clamp-2 text-md leading-snug font-semibold text-text">
          {fila.nombre}
        </span>
        <span className="mt-auto truncate text-xs text-text-muted">{detalle(fila)}</span>
      </Link>
    </li>
  );
}

/** Los fondos que más rentaron en un periodo, dentro de un grupo. Ordena datos: no recomienda. */
export function RankingFondos({
  filas,
  rotuloMes,
  pie,
}: {
  filas: readonly FilaRanking[];
  /** "del 1 al 6 de diciembre": qué cubre "Este mes". */
  rotuloMes: string | null;
  pie: React.ReactNode;
}) {
  const [periodo, setPeriodo] = useState<PeriodoRanking>("mes");
  const [grupo, setGrupo] = useState<Grupo>("todos");
  const [todos, setTodos] = useState(false);
  const definicion = PERIODOS.find((p) => p.id === periodo)!;

  const ordenados = filas
    .filter((f) => grupo === "todos" || f.categoria === grupo)
    .filter((f) => f.rentabilidad[periodo] !== null)
    .sort((a, b) => b.rentabilidad[periodo]! - a.rentabilidad[periodo]!)
    .slice(0, CANTIDAD);
  const podio = ordenados.slice(0, 3);
  const resto = ordenados.slice(3);

  return (
    <section
      aria-labelledby="ranking-fondos"
      className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-4 md:p-5"
    >
      <div className="flex flex-col gap-1">
        <h2 id="ranking-fondos" className="text-xl font-semibold text-text md:text-2xl">
          Los que más rentaron
        </h2>
        <p className="text-sm text-text-muted">
          {periodo === "mes" && rotuloMes
            ? `Este mes, ${rotuloMes}. `
            : `Rentabilidad ${definicion.frase}. `}
          Es la de su valor cuota, que ya descuenta las comisiones.
        </p>
      </div>
      <Chips
        etiqueta="Periodo del ranking"
        opciones={PERIODOS}
        activo={periodo}
        onElegir={setPeriodo}
      />
      <Chips
        etiqueta="Tipo de fondo del ranking"
        opciones={GRUPOS}
        activo={grupo}
        onElegir={setGrupo}
      />

      {ordenados.length === 0 ? (
        <p className="text-sm text-text-muted">No hay fondos con dato para este periodo.</p>
      ) : (
        <div className="flex flex-col gap-3">
          <ol aria-label="Podio del ranking" className="grid grid-cols-2 gap-3 md:grid-cols-3">
            {podio.map((f, i) => (
              <Podio key={f.run} fila={f} puesto={i + 1} periodo={periodo} />
            ))}
          </ol>
          {resto.length > 0 && (
            <ol aria-label="Ranking de fondos" start={4} className="flex flex-col">
              {resto.map((f, i) => (
                <li
                  key={f.run}
                  className={cn(i + 4 > VISIBLES_CELULAR && !todos && "max-md:hidden")}
                >
                  <Link
                    href={`/fondos/${f.run}`}
                    className="grid min-h-12 grid-cols-[1.75rem_minmax(0,1fr)_auto] items-center gap-3 border-b border-border py-2 text-sm hover:bg-surface-2"
                  >
                    <span className="text-text-subtle tabular-nums">{i + 4}</span>
                    <span className="min-w-0">
                      <span className="block truncate font-medium text-text">{f.nombre}</span>
                      <span className="block truncate text-xs text-text-muted">{detalle(f)}</span>
                    </span>
                    <Variacion valor={f.rentabilidad[periodo]! / 100} className="font-semibold" />
                  </Link>
                </li>
              ))}
            </ol>
          )}
        </div>
      )}
      {ordenados.length > VISIBLES_CELULAR && !todos && (
        <button
          type="button"
          onClick={() => setTodos(true)}
          className="h-11 rounded-lg border border-border-strong text-sm font-medium text-text hover:bg-surface-2 md:hidden"
        >
          Ver los {ordenados.length}
        </button>
      )}
      <div className="text-xs text-text-subtle">{pie}</div>
    </section>
  );
}
