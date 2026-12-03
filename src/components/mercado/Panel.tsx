import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface PanelProps {
  titulo: string;
  acciones?: ReactNode;
  children: ReactNode;
  className?: string;
}

/** Contenedor de cada sección de la página de mercado. */
export function Panel({ titulo, acciones, children, className }: PanelProps) {
  return (
    <section
      aria-label={titulo}
      className={cn("flex min-w-0 flex-col rounded-lg border border-border bg-surface", className)}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-2.5">
        <h2 className="text-sm font-semibold text-text">{titulo}</h2>
        {acciones}
      </div>
      <div className="p-4">{children}</div>
    </section>
  );
}
