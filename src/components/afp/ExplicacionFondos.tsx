import { ExternalLink } from "lucide-react";
import { CAMBIO_FONDOS_GENERACIONALES, DESCRIPCION_FONDO } from "@/config/afp";
import { formatearFecha, formatearNumero } from "@/lib/format";
import { TIPOS_FONDO, type CarteraFondo, type TipoFondo } from "@/lib/providers/sp-afp";

/** Mini explicación de los fondos A a E, con cuánto tiene cada uno en acciones según la SP. */
export function ExplicacionFondos({
  cartera,
}: {
  cartera: { fecha: string; total: Record<TipoFondo, CarteraFondo> } | null;
}) {
  return (
    <section
      aria-labelledby="como-funcionan"
      className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-4 md:p-5"
    >
      <div className="flex flex-col gap-1">
        <h2 id="como-funcionan" className="text-lg font-semibold text-text">
          Cómo funcionan los fondos A a E
        </h2>
        <p className="max-w-3xl text-md text-text-muted">
          Lo que ahorras para tu pensión se invierte en uno de cinco fondos. Las 7 AFP tienen los
          mismos cinco: van del A, con más acciones, al E, con más bonos.
        </p>
      </div>

      <ol className="grid grid-cols-1 gap-3 md:grid-cols-5 md:gap-5">
        {TIPOS_FONDO.map((t) => {
          const acciones = cartera?.total[t].rentaVariable ?? null;
          return (
            <li
              key={t}
              className="grid grid-cols-[2rem_minmax(0,1fr)] items-start gap-x-3 gap-y-1.5 md:flex md:flex-col md:gap-2"
            >
              <span className="row-span-2 text-2xl leading-none font-semibold text-text">{t}</span>
              <span className="flex flex-col">
                <span className="text-sm font-medium text-text">{DESCRIPCION_FONDO[t].riesgo}</span>
                <span className="text-xs text-text-subtle">{DESCRIPCION_FONDO[t].resumen}</span>
              </span>
              {acciones !== null && (
                <span className="flex items-center gap-2 md:w-full">
                  <span
                    aria-hidden="true"
                    className="h-2 flex-1 overflow-hidden rounded-full bg-surface-2"
                  >
                    <span
                      className="block h-full rounded-full"
                      style={{
                        width: `${Math.max(0, Math.min(100, acciones))}%`,
                        background: "var(--mezcla-acciones)",
                      }}
                    />
                  </span>
                  <span className="shrink-0 text-xs text-text tabular-nums">
                    {formatearNumero(acciones, 0)}% en acciones
                  </span>
                </span>
              )}
            </li>
          );
        })}
      </ol>

      <ul className="flex flex-col gap-2 text-sm text-text-muted">
        <li>
          Más acciones significa más altos y bajos: en un buen año para las bolsas al A le suele ir
          mejor que al E, y en uno malo, peor.
        </li>
        <li>Puedes elegir tu fondo y cambiarte. Si no eliges, se te asigna uno según tu edad.</li>
        <li>
          <strong className="font-semibold text-text">
            Cambio en {CAMBIO_FONDOS_GENERACIONALES.cuando}:
          </strong>{" "}
          con la reforma de pensiones, las cuentas pasan de los fondos A a E a fondos
          generacionales, según el año de nacimiento.{" "}
          <a
            href={CAMBIO_FONDOS_GENERACIONALES.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-primary underline-offset-2 hover:underline"
          >
            Ver en la Superintendencia
            <ExternalLink aria-hidden="true" className="size-3.5" />
          </a>
        </li>
      </ul>
      {cartera && (
        <p className="text-xs text-text-subtle">
          Porcentaje en acciones y similares (renta variable) del total de las AFP al{" "}
          {formatearFecha(cartera.fecha)}.
        </p>
      )}
    </section>
  );
}
