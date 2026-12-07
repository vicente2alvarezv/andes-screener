"use client";

import Link from "next/link";
import { useState } from "react";
import { CATEGORIAS_FONDO, type CategoriaFondo } from "@/lib/calculos/fondos";
import type { PeriodoRentabilidad } from "@/lib/providers/aafm";
import { cn } from "@/lib/utils";
import { Variacion } from "@/components/mercado/Variacion";

export interface FilaRanking {
  run: string;
  nombre: string;
  administradora: string | null;
  categoria: CategoriaFondo;
  serie: string;
  moneda: string;
  rentabilidad: Record<PeriodoRentabilidad, number | null>;
}

const PERIODOS: { id: PeriodoRentabilidad; nombre: string }[] = [
  { id: "mes", nombre: "Este mes" },
  { id: "tresMeses", nombre: "3 meses" },
  { id: "seisMeses", nombre: "6 meses" },
  { id: "unAño", nombre: "1 año" },
];

type Grupo = CategoriaFondo | "todos";
const CANTIDAD = 10;

function Chip({
  activo,
  onClick,
  children,
}: {
  activo: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={activo}
      onClick={onClick}
      className={cn(
        "flex h-11 shrink-0 items-center rounded-full border px-4 text-sm font-medium transition-colors duration-150",
        activo
          ? "border-primary bg-primary text-primary-foreground"
          : "border-border-strong bg-surface text-text hover:bg-surface-2",
      )}
    >
      {children}
    </button>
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
  const [periodo, setPeriodo] = useState<PeriodoRentabilidad>("mes");
  const [grupo, setGrupo] = useState<Grupo>("todos");
  const [todos, setTodos] = useState(false);

  const ordenados = filas
    .filter((f) => grupo === "todos" || f.categoria === grupo)
    .filter((f) => f.rentabilidad[periodo] !== null)
    .sort((a, b) => b.rentabilidad[periodo]! - a.rentabilidad[periodo]!)
    .slice(0, CANTIDAD);

  return (
    <section
      aria-labelledby="ranking-fondos"
      className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4"
    >
      <div className="flex flex-col gap-1">
        <h2 id="ranking-fondos" className="text-lg font-semibold text-text">
          Los que más rentaron
        </h2>
        <p className="text-sm text-text-muted">
          {periodo === "mes" && rotuloMes ? `Este mes, ${rotuloMes}. ` : ""}
          Ordenados por la rentabilidad de su valor cuota, que ya descuenta las comisiones.
        </p>
      </div>
      <div
        role="group"
        aria-label="Periodo del ranking"
        className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:flex-wrap md:px-0"
      >
        {PERIODOS.map((p) => (
          <Chip key={p.id} activo={periodo === p.id} onClick={() => setPeriodo(p.id)}>
            {p.nombre}
          </Chip>
        ))}
      </div>
      <div
        role="group"
        aria-label="Tipo de fondo del ranking"
        className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:flex-wrap md:px-0"
      >
        {[{ id: "todos" as const, nombre: "Todos" }, ...CATEGORIAS_FONDO].map((c) => (
          <Chip key={c.id} activo={grupo === c.id} onClick={() => setGrupo(c.id)}>
            {c.nombre}
          </Chip>
        ))}
      </div>

      {ordenados.length === 0 ? (
        <p className="text-sm text-text-muted">No hay fondos con dato para este periodo.</p>
      ) : (
        <ol aria-label="Ranking de fondos" className="flex flex-col">
          {ordenados.map((f, i) => (
            <li key={f.run} className={cn(i >= 5 && !todos && "max-md:hidden")}>
              <Link
                href={`/fondos/${f.run}`}
                className="grid min-h-12 grid-cols-[1.75rem_minmax(0,1fr)_auto] items-center gap-3 border-b border-border py-2 text-sm hover:bg-surface-2"
              >
                <span className="text-text-subtle tabular-nums">{i + 1}</span>
                <span className="min-w-0">
                  <span className="block truncate font-medium text-text">{f.nombre}</span>
                  <span className="block truncate text-xs text-text-muted">
                    {[
                      f.administradora,
                      `serie ${f.serie}`,
                      f.moneda === "USD" ? "en dólares" : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </span>
                <Variacion valor={f.rentabilidad[periodo]! / 100} className="font-semibold" />
              </Link>
            </li>
          ))}
        </ol>
      )}
      {ordenados.length > 5 && !todos && (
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
