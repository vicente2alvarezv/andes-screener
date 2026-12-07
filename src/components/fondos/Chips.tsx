"use client";

import { useLayoutEffect, useRef } from "react";
import { cn } from "@/lib/utils";

export interface OpcionChip<T extends string> {
  id: T;
  nombre: string;
  /** Texto chico al lado del nombre (por ejemplo, cuántos fondos hay). */
  extra?: string | number;
}

/**
 * Fila de botones tipo píldora para elegir una opción. En celular se desliza de lado; la opción
 * elegida se deja a la vista (si viene de la URL, puede estar fuera de la pantalla).
 */
export function Chips<T extends string>({
  etiqueta,
  opciones,
  activo,
  onElegir,
  className,
}: {
  etiqueta: string;
  opciones: readonly OpcionChip<T>[];
  activo: T;
  onElegir: (id: T) => void;
  className?: string;
}) {
  const fila = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const contenedor = fila.current;
    const boton = contenedor?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!contenedor || !boton) return;
    // Solo de lado: scrollIntoView también movería la página hacia abajo.
    const izquierda = boton.offsetLeft - contenedor.offsetLeft;
    const derecha = izquierda + boton.offsetWidth;
    if (
      izquierda < contenedor.scrollLeft ||
      derecha > contenedor.scrollLeft + contenedor.clientWidth
    ) {
      contenedor.scrollLeft = Math.max(0, izquierda - 16);
    }
  }, [activo]);

  return (
    <div
      ref={fila}
      role="group"
      aria-label={etiqueta}
      className={cn(
        "-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:flex-wrap md:px-0",
        className,
      )}
    >
      {opciones.map((o) => (
        <button
          key={o.id}
          type="button"
          aria-pressed={activo === o.id}
          onClick={() => onElegir(o.id)}
          className={cn(
            "flex h-11 shrink-0 items-center gap-1.5 rounded-full border px-4 text-sm font-medium transition-colors duration-150",
            activo === o.id
              ? "border-primary bg-primary text-primary-foreground"
              : "border-border-strong bg-surface text-text hover:bg-surface-2",
          )}
        >
          {o.nombre}
          {o.extra !== undefined && (
            <span
              className={cn("tabular-nums", activo === o.id ? "opacity-80" : "text-text-subtle")}
            >
              {o.extra}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}
