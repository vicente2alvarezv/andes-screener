import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Marco del plato: a todo el ancho y con el alto de la primera pantalla. `--relieve-reserva` es todo lo
 * que en esa pantalla no es escenario (encabezado, periodo…).
 */
export function Escenario({ className, children }: { className?: string; children?: ReactNode }) {
  return (
    <section
      aria-label="Mapa de calor"
      className={cn(
        "relative -mx-4 h-[clamp(27rem,calc(100svh-var(--relieve-reserva)),56rem)] touch-pan-y select-none [--relieve-reserva:13.25rem] md:-mx-6 md:[--relieve-reserva:10rem] xl:[--relieve-reserva:7rem]",
        className,
      )}
    >
      {/* Luz de estudio detrás del plato: se funde con el fondo de la página. */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-[radial-gradient(60%_52%_at_50%_56%,color-mix(in_oklab,var(--surface-3),var(--text)_9%),transparent)]"
      />
      {children}
    </section>
  );
}

/** Silueta del plato mientras llegan los datos o la librería 3D. */
export function PlatoVacio() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 grid place-items-center pt-16"
    >
      <div className="aspect-[1.15] w-[min(64%,30rem)] [transform:perspective(60rem)_rotateX(38deg)_rotateZ(-7deg)] animate-pulse rounded-3xl bg-surface-3" />
    </div>
  );
}
