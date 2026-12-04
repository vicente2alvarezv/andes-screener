import { formatearVariacion } from "@/lib/format";
import { cn } from "@/lib/utils";

export const TEXTO_APROXIMADA =
  "Aproximada: la fuente no entregó el cierre de alguna fecha y se usó el último precio transado de ese día.";

/** Color semántico de una variación (nunca es la única señal: el signo siempre se ve). */
export function claseVariacion(valor: number | null): string {
  if (valor === null) return "text-text-subtle";
  const redondeado = Number((valor * 100).toFixed(2));
  if (redondeado > 0) return "text-positive";
  if (redondeado < 0) return "text-negative";
  return "text-neutral";
}

interface VariacionProps {
  valor: number | null;
  aproximada?: boolean;
  /** Texto cuando no hay valor (por qué falta). */
  motivo?: string | null;
  decimales?: number;
  className?: string;
}

/** `+1,24%` / `−0,87%` en verde o rojo; "≈" si se usó un cierre aproximado; "—" si no hay dato. */
export function Variacion({
  valor,
  aproximada = false,
  motivo,
  decimales = 2,
  className,
}: VariacionProps) {
  if (valor === null) {
    return (
      <span className={cn("text-text-subtle tabular-nums", className)} title={motivo ?? undefined}>
        —
      </span>
    );
  }
  return (
    <span
      className={cn("tabular-nums", claseVariacion(valor), className)}
      title={aproximada ? TEXTO_APROXIMADA : undefined}
    >
      {aproximada && (
        <>
          <span aria-hidden="true" className="mr-0.5 text-text-subtle">
            ≈
          </span>
          <span className="sr-only">aproximadamente </span>
        </>
      )}
      {formatearVariacion(valor, decimales)}
    </span>
  );
}
