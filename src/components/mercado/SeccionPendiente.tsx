import { cn } from "@/lib/utils";

interface SeccionPendienteProps {
  titulo: string;
  descripcion: string;
  fase: number;
  className?: string;
}

/**
 * Espacio reservado para una sección que aún no tiene datos reales.
 * Deliberadamente no imita un skeleton de carga: no hay nada cargando todavía.
 */
export function SeccionPendiente({ titulo, descripcion, fase, className }: SeccionPendienteProps) {
  return (
    <section
      aria-label={titulo}
      className={cn(
        "relative flex min-h-32 flex-col overflow-hidden rounded-lg border border-border bg-surface",
        className,
      )}
    >
      <div className="pointer-events-none absolute inset-0 fondo-puntos [mask-image:linear-gradient(to_bottom,black,transparent_85%)] opacity-60" />
      <div className="relative flex items-center justify-between gap-3 border-b border-border px-4 py-3">
        <h2 className="text-sm font-semibold text-text">{titulo}</h2>
        <span className="rounded-full border border-border bg-surface-2 px-2 py-0.5 text-2xs font-medium text-text-muted">
          Fase {fase}
        </span>
      </div>
      <p className="relative max-w-md px-4 py-4 text-sm text-text-muted">{descripcion}</p>
    </section>
  );
}
