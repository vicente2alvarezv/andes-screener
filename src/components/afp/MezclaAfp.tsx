import { tramosMezcla } from "@/lib/afp-vista";
import { formatearNumero } from "@/lib/format";
import type { CarteraFondo } from "@/lib/providers/sp-afp";
import { cn } from "@/lib/utils";

const pct = (v: number) => `${formatearNumero(v, 1, 1)}%`;

/** Barra de la cartera: acciones y bonos, en Chile y afuera. */
export function BarraCartera({
  cartera,
  className,
}: {
  cartera: CarteraFondo;
  className?: string;
}) {
  return (
    <div
      aria-hidden="true"
      className={cn("flex h-2.5 overflow-hidden rounded-full bg-surface-2", className)}
    >
      {tramosMezcla(cartera).map((t) =>
        t.valor > 0 ? (
          <span
            key={t.id}
            className="block h-full"
            style={{ width: `${Math.min(100, t.valor)}%`, background: t.color }}
          />
        ) : null,
      )}
    </div>
  );
}

/** La barra con sus cuatro partes en cifras, y lo que queda fuera (derivados y otros). */
export function MezclaAfp({ cartera }: { cartera: CarteraFondo }) {
  const fuera = cartera.derivados + cartera.otros;
  return (
    <div className="flex flex-col gap-2.5">
      <BarraCartera cartera={cartera} className="h-3" />
      <ul className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm">
        {tramosMezcla(cartera).map((t) => (
          <li key={t.id} className="flex items-center justify-between gap-2">
            <span className="flex min-w-0 items-center gap-2 text-text-muted">
              <span
                aria-hidden="true"
                className="size-2.5 shrink-0 rounded-sm"
                style={{ background: t.color }}
              />
              <span className="truncate">{t.nombre}</span>
            </span>
            <span className="text-text tabular-nums">{pct(t.valor)}</span>
          </li>
        ))}
      </ul>
      {Math.abs(fuera) >= 0.5 && (
        <p className="text-xs text-text-subtle">Derivados y otros activos: {pct(fuera)}.</p>
      )}
    </div>
  );
}
