"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import type { ResumenAfp } from "@/lib/calculos/afp";
import { formatearMontoAbreviado } from "@/lib/format";
import { Variacion } from "@/components/mercado/Variacion";
import { cn } from "@/lib/utils";

const FONDOS = ["A", "B", "C", "D", "E"] as const;

const pastilla = (activa: boolean) =>
  cn(
    "flex h-11 shrink-0 items-center rounded-full border px-4 text-sm font-medium transition-colors duration-150",
    activa
      ? "border-primary bg-primary/15 text-text"
      : "border-border bg-surface text-text-muted hover:text-text",
  );

/**
 * "Tu AFP y tu fondo": eliges las dos y ves altiro cómo le fue, frente a las otras 6 AFP en el
 * mismo fondo. Solo cifras de la Superintendencia; si falta una, "—".
 */
export function TuAfp({ afps, rotulo }: { afps: readonly ResumenAfp[]; rotulo: string | null }) {
  const [id, setId] = useState<string | null>(null);
  const [tipo, setTipo] = useState<(typeof FONDOS)[number]>("C");
  const afp = afps.find((a) => a.id === id) ?? null;
  const valor = (a: ResumenAfp) =>
    a.fondos.find((f) => f.tipo === tipo)?.rentabilidad?.doceMeses ?? null;
  const ranking = afps
    .map((a) => ({ a, v: valor(a) }))
    .filter((x): x is { a: ResumenAfp; v: number } => x.v !== null)
    .sort((x, y) => y.v - x.v);
  const puesto = afp ? ranking.findIndex((x) => x.a.id === afp.id) + 1 : 0;
  const fondo = afp?.fondos.find((f) => f.tipo === tipo) ?? null;

  return (
    <section
      aria-labelledby="tu-afp"
      className="flex flex-col gap-4 rounded-xl border border-border p-4 md:p-5"
      style={{
        background:
          "linear-gradient(120deg, color-mix(in oklab, var(--primary) 10%, var(--surface)), var(--surface) 70%)",
      }}
    >
      <h2 id="tu-afp" className="text-xl font-semibold text-text">
        ¿En qué AFP estás?
      </h2>
      <div role="group" aria-label="Tu AFP" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
        {afps.map((a) => (
          <button
            key={a.id}
            type="button"
            aria-pressed={a.id === id}
            onClick={() => setId(a.id)}
            className={pastilla(a.id === id)}
          >
            {a.nombre}
          </button>
        ))}
      </div>
      <div role="group" aria-label="Tu fondo" className="flex items-center gap-2">
        <span className="text-sm text-text-muted">Fondo</span>
        {FONDOS.map((f) => (
          <button
            key={f}
            type="button"
            aria-pressed={f === tipo}
            onClick={() => setTipo(f)}
            className={cn(pastilla(f === tipo), "w-11 justify-center px-0")}
          >
            {f}
          </button>
        ))}
      </div>

      {afp ? (
        <div className="flex max-w-xl flex-col gap-3 rounded-lg bg-surface p-4">
          <p className="text-sm text-text-muted">
            Fondo {tipo} de {afp.nombre}, rentabilidad real en 12 meses
            {rotulo && ` (${rotulo})`}
          </p>
          <p className="text-3xl font-semibold">
            <Variacion
              valor={
                fondo?.rentabilidad?.doceMeses != null ? fondo.rentabilidad.doceMeses / 100 : null
              }
            />
          </p>
          {puesto > 0 && (
            <p className="text-sm text-text">
              Puesto {puesto} de {ranking.length} entre las AFP en el fondo {tipo}.
            </p>
          )}
          {/* Lista y no barras: si todas rentaron negativo, la barra más larga sería la peor. */}
          <ol aria-label={`Puesto de cada AFP en tu fondo ${tipo}`} className="flex flex-col">
            {ranking.map(({ a, v }, i) => (
              <li
                key={a.id}
                aria-current={a.id === afp.id ? "true" : undefined}
                className={cn(
                  "grid grid-cols-[1.5rem_minmax(0,1fr)_auto] items-center gap-2 rounded-md px-2 py-1.5 text-sm",
                  a.id === afp.id ? "bg-primary/15 font-semibold text-text" : "text-text-muted",
                )}
              >
                <span className="text-xs text-text-subtle tabular-nums">{i + 1}</span>
                <span className="truncate">{a.nombre}</span>
                <Variacion valor={v / 100} decimales={2} />
              </li>
            ))}
          </ol>
          <p className="text-xs text-text-subtle">
            {afp.nombre} administra{" "}
            {afp.patrimonio ? formatearMontoAbreviado(afp.patrimonio, "CLP") : "—"}. La rentabilidad
            pasada no asegura la futura.
          </p>
          <Link
            href={`/afp/${afp.id}`}
            className="inline-flex min-h-11 w-fit items-center gap-1.5 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
          >
            Ver todo de {afp.nombre}
            <ArrowRight aria-hidden="true" className="size-4" />
          </Link>
        </div>
      ) : (
        <p className="text-sm text-text-muted">
          Elige tu AFP y tu fondo para ver cómo le fue frente a las otras.
        </p>
      )}
    </section>
  );
}
