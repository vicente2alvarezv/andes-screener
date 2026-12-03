import { DEFINICIONES } from "@/config/definiciones";
import type { MercadoId } from "@/config/mercados";
import { NOTICIAS } from "@/config/noticias";
import type { GrupoNoticia, NoticiaDestacada } from "@/lib/calculos/noticias";
import type { MovimientoHoy } from "@/lib/datos/mercado";
import type { RespuestaNoticias } from "@/lib/datos/noticias";
import { formatearMomento, formatearSigma } from "@/lib/format";
import { EnlaceAccion } from "./EnlaceAccion";
import { Variacion } from "./Variacion";

const NOMBRE_FUENTE = new Map(
  Object.values(NOTICIAS).flatMap((n) => n.fuentes.map((f) => [f.id, f.nombreCorto] as const)),
);

function Medios({ grupo, ahora }: { grupo: GrupoNoticia; ahora: number }) {
  return (
    <p className="text-2xs text-text-subtle tabular-nums">
      {grupo.fuentes.map((f) => NOMBRE_FUENTE.get(f) ?? f).join(" · ")} ·{" "}
      {formatearMomento(grupo.principal.publicadaEn, ahora)}
    </p>
  );
}

function Titular({ grupo }: { grupo: GrupoNoticia }) {
  return (
    <a
      href={grupo.principal.enlace}
      target="_blank"
      rel="noopener noreferrer"
      className="text-sm leading-snug font-medium text-text decoration-text-subtle underline-offset-2 hover:underline"
    >
      {grupo.principal.titulo}
      <span className="sr-only"> (se abre en otra pestaña)</span>
    </a>
  );
}

function razones(d: NoticiaDestacada, nombres: ReadonlyMap<string, string>): string[] {
  const nombre = (t: string) => nombres.get(t) ?? t;
  const lista = [`menciona a ${d.tickers.map(nombre).join(", ")}`];
  if (d.temas.length) lista.push(`tema: ${d.temas.slice(0, 2).join(" y ")}`);
  if (d.fuentes.length > 1) lista.push(`la publican ${d.fuentes.length} medios`);
  for (const m of d.moviendose) {
    lista.push(`${nombre(m.ticker)} se mueve ${formatearSigma(m.sorpresa)} hoy`);
  }
  return lista;
}

function Destacada({
  d,
  posicion,
  filas,
  nombres,
  ahora,
}: {
  d: NoticiaDestacada;
  posicion: number;
  filas: ReadonlyMap<string, MovimientoHoy>;
  nombres: ReadonlyMap<string, string>;
  ahora: number;
}) {
  return (
    <li className="flex gap-3 border-b border-border py-3 first:pt-0 last:border-b-0 last:pb-0">
      <span
        aria-hidden="true"
        className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-surface-2 text-xs font-semibold text-text-muted tabular-nums"
      >
        {posicion}
      </span>
      <div className="flex min-w-0 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-1.5">
          {d.nueva && (
            <span className="rounded-sm bg-primary/15 px-1.5 py-0.5 text-2xs font-semibold text-primary">
              Nueva
            </span>
          )}
          {d.tickers.map((t) => {
            const fila = filas.get(t);
            return (
              <span
                key={t}
                className="rounded-sm border border-border px-1.5 py-0.5 text-2xs tabular-nums"
              >
                {fila ? (
                  <EnlaceAccion
                    ticker={t}
                    simbolo={fila.simbolo}
                    className="font-semibold text-text"
                  >
                    {t}
                  </EnlaceAccion>
                ) : (
                  <span className="font-semibold text-text">{t}</span>
                )}
                {fila && (
                  <Variacion valor={fila.variacion} aproximada={fila.aproximada} className="ml-1" />
                )}
              </span>
            );
          })}
        </div>
        <Titular grupo={d} />
        <Medios grupo={d} ahora={ahora} />
        <p className="text-2xs text-text-muted">
          <span className="font-medium">Por qué está aquí:</span> {razones(d, nombres).join(" · ")}
        </p>
      </div>
    </li>
  );
}

interface NoticiasProps {
  mercado: MercadoId;
  noticias: RespuestaNoticias;
  /** Filas del día (1D) por ticker, para mostrar cómo se mueve cada empresa mencionada. */
  filasHoy: ReadonlyMap<string, MovimientoHoy>;
  ahora: number;
}

/** Noticias que afectan a empresas del universo (Fase 4) y las últimas publicadas. */
export function Noticias({ mercado, noticias, filasHoy, ahora }: NoticiasProps) {
  const { fuentes, nota } = NOTICIAS[mercado];
  const nombres = new Map([...filasHoy.values()].map((f) => [f.ticker, f.nombreCorto]));
  const caidas = noticias.fuentesConError
    .map((id) => fuentes.find((f) => f.id === id)?.nombre ?? id)
    .join(", ");
  const todasCaidas = noticias.fuentesConError.length === fuentes.length;

  if (todasCaidas) {
    return (
      <p className="text-sm text-text-muted">
        Los medios no respondieron. Se vuelve a intentar en unos minutos.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <h3 className="mb-2 text-xs font-semibold text-text-muted">
            Lo que más afecta a las empresas
          </h3>
          {noticias.destacadas.length === 0 ? (
            <p className="text-sm text-text-muted">
              En las últimas 36 horas no hay noticias que nombren a alguna de las{" "}
              {DEFINICIONES[mercado].universoTexto}.
            </p>
          ) : (
            <ol className="flex flex-col" data-testid="noticias-destacadas">
              {noticias.destacadas.map((d, i) => (
                <Destacada
                  key={d.principal.id}
                  d={d}
                  posicion={i + 1}
                  filas={filasHoy}
                  nombres={nombres}
                  ahora={ahora}
                />
              ))}
            </ol>
          )}
        </div>
        <div className="lg:col-span-5">
          <h3 className="mb-2 text-xs font-semibold text-text-muted">
            Últimas noticias económicas
          </h3>
          {noticias.ultimas.length === 0 ? (
            <p className="text-sm text-text-muted">Sin otras noticias en las últimas 36 horas.</p>
          ) : (
            <ul className="flex flex-col">
              {noticias.ultimas.map((g) => (
                <li
                  key={g.principal.id}
                  className="flex flex-col gap-0.5 border-b border-border py-2 first:pt-0 last:border-b-0"
                >
                  <Titular grupo={g} />
                  <Medios grupo={g} ahora={ahora} />
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
      <p className="border-t border-border pt-3 text-2xs text-text-subtle">
        Selección automática por reglas, no por IA: empresas mencionadas, temas que suelen mover una
        acción (resultados, dividendos, fusiones, reguladores…), cuántos medios la publican y si la
        acción se mueve fuera de lo común hoy; lo más reciente pesa más. {nota}, revisados cada 5
        minutos
        {noticias.consultadoEn &&
          ` (última revisión: ${formatearMomento(noticias.consultadoEn, ahora)})`}
        .{caidas && ` No respondió: ${caidas}.`}
      </p>
    </div>
  );
}
