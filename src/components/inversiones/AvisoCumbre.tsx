import { ArrowUpRight, Layers } from "lucide-react";
import { INVERSIONES } from "@/config/mercados";
import { cn } from "@/lib/utils";

/**
 * Invitación a Mis inversiones (Cumbre). Describe lo que hace la herramienta, sin prometer
 * rentabilidad ni decir que se invertirá "mejor" (CMF).
 */
const TEXTOS = {
  fondos: {
    titulo: "Combina fondos y acciones en Mis inversiones",
    texto:
      "Arma tu portafolio con fondos mutuos y acciones de Chile y EE.UU., y mira cuánto se mueve la mezcla, de dónde viene su riesgo y qué pasaría con otra combinación.",
  },
  mercado: {
    titulo: "Arma tu portafolio en Mis inversiones",
    texto:
      "Junta acciones de Chile y EE.UU. con fondos mutuos, y mira cuánto se mueve la mezcla y qué parte del riesgo aporta cada una.",
  },
} as const;

export function AvisoCumbre({
  variante,
  className,
}: {
  variante: keyof typeof TEXTOS;
  className?: string;
}) {
  const { titulo, texto } = TEXTOS[variante];
  return (
    <aside
      aria-label="Mis inversiones"
      className={cn(
        "flex flex-col gap-3 rounded-xl border border-border p-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6 md:p-5",
        className,
      )}
      style={{
        background:
          "linear-gradient(120deg, color-mix(in oklab, var(--primary) 10%, var(--surface)), var(--surface) 70%)",
      }}
    >
      <div className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary/15 text-primary"
        >
          <Layers className="size-5" />
        </span>
        <div className="flex flex-col gap-1">
          <p className="text-md font-semibold text-text">{titulo}</p>
          <p className="max-w-2xl text-sm text-text-muted">
            {texto} Se calcula en tu dispositivo y describe el pasado: no es una recomendación.
          </p>
        </div>
      </div>
      <a
        href={INVERSIONES.ruta}
        className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
      >
        Ir a Mis inversiones
        <ArrowUpRight aria-hidden="true" className="size-4" />
      </a>
    </aside>
  );
}
