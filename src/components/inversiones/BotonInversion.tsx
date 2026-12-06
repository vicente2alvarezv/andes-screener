import { ArrowUpRight, Plus } from "lucide-react";
import { enlaceAgregar, type MercadoId } from "@/config/mercados";
import { claveInversion } from "@/lib/inversiones";
import { cn } from "@/lib/utils";

/** Lleva la acción a Cumbre, el sitio de portafolios, donde queda agregada al portafolio activo. */
export function BotonInversion({
  mercado,
  ticker,
  largo = false,
}: {
  mercado: MercadoId;
  ticker: string;
  largo?: boolean;
}) {
  return (
    <a
      href={enlaceAgregar(claveInversion(mercado, ticker))}
      aria-label={largo ? undefined : `${ticker}: agregar a mi portafolio en Cumbre`}
      className={cn(
        "inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-md bg-primary px-3.5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90",
      )}
    >
      <Plus aria-hidden="true" className="size-4" strokeWidth={2.5} />
      {largo ? "Agregar a mi portafolio en Cumbre" : "Agregar"}
      {largo && <ArrowUpRight aria-hidden="true" className="size-3.5" />}
    </a>
  );
}
