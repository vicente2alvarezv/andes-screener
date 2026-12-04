import type { TarjetaIndicador } from "@/lib/datos/indicadores";
import {
  formatearFecha,
  formatearMomento,
  formatearNumero,
  formatearPuntosBase,
  formatearPrecio,
} from "@/lib/format";
import { cn } from "@/lib/utils";
import { Sparkline } from "./Sparkline";
import { Variacion } from "./Variacion";

function valorFormateado(t: TarjetaIndicador): string {
  if (t.valor === null) return "—";
  if (t.unidad === "puntos") return formatearNumero(t.valor, t.decimales, t.decimales);
  if (t.unidad === "tasa") return `${formatearNumero(t.valor, t.decimales, t.decimales)}%`;
  return formatearPrecio(t.valor, t.unidad, t.decimales);
}

function Cambio({ t }: { t: TarjetaIndicador }) {
  if (t.unidad === "tasa") {
    const pb = t.cambioPuntosBase;
    if (pb === null) return <span className="text-text-subtle tabular-nums">—</span>;
    // Una tasa que sube no es "buena" ni "mala": se muestra sin color.
    return (
      <span className="text-text tabular-nums" title="1 punto base = 0,01 punto porcentual">
        {formatearPuntosBase(pb)}
      </span>
    );
  }
  return (
    <Variacion
      valor={t.variacion}
      aproximada={t.aproximada}
      motivo={t.motivo}
      className={t.neutro ? "text-text" : undefined}
    />
  );
}

function Tarjeta({
  t,
  ahora,
  enGrilla,
}: {
  t: TarjetaIndicador;
  ahora: number;
  enGrilla: boolean;
}) {
  const sinCambio = t.variacion === null && t.cambioPuntosBase === null;
  return (
    <article
      className={cn(
        "flex flex-col gap-2 rounded-lg border border-border bg-surface p-3 sm:w-auto sm:min-w-0",
        enGrilla ? "min-w-0" : "w-40 shrink-0 snap-start",
      )}
      data-indicador={t.codigo}
    >
      <header className="min-w-0">
        <h3 className="truncate text-sm font-semibold text-text">{t.nombre}</h3>
        <p className="truncate text-2xs text-text-subtle" title={t.detalle}>
          {t.detalle}
        </p>
      </header>
      {t.valor === null ? (
        <p className="text-xs text-text-muted">{t.motivo}</p>
      ) : (
        <div className="flex flex-col gap-1.5 sm:flex-row sm:items-end sm:justify-between sm:gap-2">
          <div className="min-w-0">
            <p className="text-base font-semibold text-text tabular-nums sm:truncate">
              {valorFormateado(t)}
            </p>
            <p className="text-xs">
              <Cambio t={t} />
              {sinCambio && t.motivo && <span className="ml-1 text-text-subtle">{t.motivo}</span>}
            </p>
          </div>
          <Sparkline valores={t.trayectoria} ancho={64} alto={26} className="shrink-0" />
        </div>
      )}
      {t.fecha && (
        <p className="text-2xs text-text-subtle tabular-nums">
          {t.hora
            ? `Último dato: ${formatearMomento(t.hora, ahora)}`
            : `Valor del ${formatearFecha(t.fecha)}`}
        </p>
      )}
    </article>
  );
}

export function TiraIndicadores({
  indicadores,
  ahora,
  enGrilla = false,
}: {
  indicadores: readonly TarjetaIndicador[];
  ahora: number;
  /** En celular, dos columnas en vez de una fila que se desliza. */
  enGrilla?: boolean;
}) {
  const grupos = [...new Set(indicadores.map((t) => t.grupo))]
    .map((grupo) => ({ grupo, tarjetas: indicadores.filter((t) => t.grupo === grupo) }))
    .filter((g) => g.tarjetas.length > 0);
  return (
    <section aria-label="Indicadores" className="flex flex-col gap-3">
      {grupos.map(({ grupo, tarjetas }) => (
        <div key={grupo} className="flex flex-col gap-1.5">
          <h2 className="text-2xs font-semibold tracking-wide text-text-subtle uppercase">
            {grupo}
          </h2>
          {/* En celular, una fila que se desliza; desde sm, grilla. */}
          <div
            className={cn(
              "gap-2.5",
              enGrilla ? "grid grid-cols-2" : "flex snap-x snap-mandatory overflow-x-auto pb-1",
              "sm:grid sm:snap-none sm:grid-cols-3 sm:overflow-visible sm:pb-0",
              tarjetas.length >= 5 && tarjetas.length % 4 !== 0
                ? "lg:grid-cols-5"
                : "lg:grid-cols-4",
            )}
          >
            {tarjetas.map((t) => (
              <Tarjeta key={t.codigo} t={t} ahora={ahora} enGrilla={enGrilla} />
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}
