"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { PERIODOS_FONDO, type PeriodoFondo } from "@/config/fondos";
import type { CeldaPeso } from "@/lib/fondos-vista";
import { formatearNumero } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Variacion } from "@/components/mercado/Variacion";
import { MapaPesos } from "./MapaPesos";

const esPeriodo = (v: string | null): v is PeriodoFondo => PERIODOS_FONDO.some((p) => p.id === v);

export interface PropsMapaPeriodos {
  celdas: Record<PeriodoFondo, CeldaPeso[]>;
  /** Promedio ponderado de sus acciones en cada periodo y qué parte de ellas tiene dato. */
  movimiento: Record<PeriodoFondo, { variacion: number; cubre: number } | null>;
}

/**
 * Mapa de las acciones chilenas de un fondo con selector de periodo (hoy, 1 semana… 1 año). El
 * periodo vive en `?periodo=` para compartir la vista.
 */
export function MapaPeriodos({ celdas, movimiento }: PropsMapaPeriodos) {
  const params = useSearchParams();
  const [periodo, setPeriodo] = useState<PeriodoFondo>(() => {
    const v = params.get("periodo");
    return esPeriodo(v) ? v : "1D";
  });
  const definicion = PERIODOS_FONDO.find((p) => p.id === periodo)!;
  const mov = movimiento[periodo];

  const elegir = (p: PeriodoFondo) => {
    setPeriodo(p);
    const url = new URL(window.location.href);
    if (p === "1D") url.searchParams.delete("periodo");
    else url.searchParams.set("periodo", p);
    window.history.replaceState(null, "", url);
  };

  return (
    <div className="flex flex-col gap-3">
      <div
        role="group"
        aria-label="Periodo del mapa"
        className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:flex-wrap md:px-0"
      >
        {PERIODOS_FONDO.map((p) => (
          <button
            key={p.id}
            type="button"
            aria-pressed={periodo === p.id}
            onClick={() => elegir(p.id)}
            className={cn(
              "flex h-11 shrink-0 items-center rounded-full border px-4 text-sm font-medium transition-colors duration-150",
              periodo === p.id
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border-strong bg-surface text-text hover:bg-surface-2",
            )}
          >
            {p.nombre}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <Variacion valor={mov?.variacion ?? null} className="text-3xl font-semibold" />
        <span className="text-sm text-text-muted">
          sus acciones chilenas {definicion.frase}, según su peso en el fondo
        </span>
      </div>
      <p className="text-sm text-text-muted">{definicion.explicacion}</p>

      <MapaPesos
        celdas={celdas[periodo]}
        etiqueta={`Mapa de calor de las acciones del fondo: ${definicion.nombre}`}
      />

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-2xs text-text-subtle">
        <span className="tabular-nums">−{formatearNumero(definicion.umbral * 100)}%</span>
        <span
          aria-hidden="true"
          className="h-2 w-32 rounded-full"
          style={{
            background:
              "linear-gradient(to right, var(--heat-neg), var(--heat-neutral), var(--heat-pos))",
          }}
        />
        <span className="tabular-nums">+{formatearNumero(definicion.umbral * 100)}%</span>
        <span>Tamaño = % del fondo. Toca una acción para ver su detalle.</span>
      </div>
      <p className="text-xs text-text-subtle">
        El número grande promedia el cambio de estas acciones según su peso en la cartera informada.
        No es la rentabilidad del fondo, que además tiene bonos, caja y comisiones, y pudo cambiar
        su cartera desde entonces.
        {mov &&
          mov.cubre < 0.98 &&
          ` Las acciones con dato son el ${formatearNumero(mov.cubre * 100, 0)}% de sus acciones chilenas; las demás van en gris.`}
      </p>
    </div>
  );
}
