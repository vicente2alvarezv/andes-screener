import type { TarjetaIndicador } from "@/lib/datos/indicadores";
import { formatearFecha, formatearNumero, formatearPrecio } from "@/lib/format";
import { Sparkline } from "./Sparkline";
import { Variacion } from "./Variacion";

function valorFormateado(t: TarjetaIndicador): string {
  if (t.valor === null) return "—";
  if (t.unidad === "puntos") return formatearNumero(t.valor, t.decimales, t.decimales);
  return formatearPrecio(t.valor, t.unidad, t.decimales);
}

export function TiraIndicadores({ indicadores }: { indicadores: readonly TarjetaIndicador[] }) {
  return (
    <section aria-label="Indicadores" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {indicadores.map((t) => (
        <article
          key={t.codigo}
          className="flex min-w-0 flex-col gap-2 rounded-lg border border-border bg-surface p-3.5"
        >
          <header className="min-w-0">
            <h3 className="text-sm font-semibold text-text">{t.nombre}</h3>
            <p className="truncate text-2xs text-text-subtle" title={t.detalle}>
              {t.detalle}
            </p>
          </header>
          {t.valor === null ? (
            <p className="text-xs text-text-muted">{t.motivo}</p>
          ) : (
            <div className="flex flex-col gap-1.5 sm:flex-row sm:items-end sm:justify-between sm:gap-2">
              <div className="min-w-0">
                <p className="text-base font-semibold text-text tabular-nums sm:truncate sm:text-lg">
                  {valorFormateado(t)}
                </p>
                <p className="text-xs">
                  <Variacion valor={t.variacion} aproximada={t.aproximada} motivo={t.motivo} />
                  {t.variacion === null && t.motivo && (
                    <span className="ml-1 text-text-subtle">{t.motivo}</span>
                  )}
                </p>
              </div>
              <Sparkline valores={t.trayectoria} ancho={72} alto={28} className="shrink-0" />
            </div>
          )}
          {t.fecha && (
            <p className="text-2xs text-text-subtle">Último dato: {formatearFecha(t.fecha)}</p>
          )}
        </article>
      ))}
    </section>
  );
}
