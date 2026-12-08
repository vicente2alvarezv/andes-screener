"use client";

import { ArrowUpRight, ChevronRight, X } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { formatearNumero } from "@/lib/format";
import { Variacion } from "@/components/mercado/Variacion";

export interface DetalleInversion {
  llave: string;
  titulo: string;
  /** Una línea simple: qué es. */
  resumen: string;
  porcentaje: number;
  /** Ticker chileno: se abre con la ficha de acción de la página. */
  accion: string | null;
  explicacion: {
    parrafos: string[];
    datos: { etiqueta: string; valor: string }[];
    sinRentabilidad: string | null;
  } | null;
  renta: {
    fuente: string;
    moneda: string | null;
    periodos: { nombre: string; valor: number | null }[];
    /** Ficha en Andes, si es otro fondo chileno. */
    enlace: string | null;
  } | null;
}

const pct = (v: number) => `${formatearNumero(v, 2, 2)}%`;

function Fila({ d, onAbrir }: { d: DetalleInversion; onAbrir: () => void }) {
  const contenido = (
    <>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium text-text">{d.titulo}</span>
        <span className="block truncate text-xs text-text-muted">{d.resumen}</span>
      </span>
      <span className="text-text tabular-nums">{pct(d.porcentaje)}</span>
      <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-text-subtle" />
    </>
  );
  const clase =
    "flex min-h-12 w-full items-center justify-between gap-3 border-b border-border py-2 text-left text-sm hover:bg-surface-2";
  if (d.accion) {
    // La ficha de acción de la página escucha los enlaces con `data-accion`.
    return (
      <a
        href={`https://finance.yahoo.com/quote/${d.accion}.SN`}
        data-accion={d.accion}
        className={clase}
      >
        {contenido}
      </a>
    );
  }
  return (
    <button type="button" onClick={onAbrir} className={clase} aria-haspopup="dialog">
      {contenido}
    </button>
  );
}

/** Las inversiones más grandes del fondo; al tocar una se explica qué es y cuánto ha rentado. */
export function InversionesPrincipales({ detalles }: { detalles: readonly DetalleInversion[] }) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const [abierta, setAbierta] = useState<DetalleInversion | null>(null);

  return (
    <>
      {/* minmax(0,1fr): un nombre largo se corta con "…" en vez de ensanchar la página. */}
      <ol className="grid grid-cols-1 lg:auto-cols-[minmax(0,1fr)] lg:grid-flow-col lg:grid-rows-5 lg:gap-x-10">
        {detalles.map((d) => (
          <li key={d.llave}>
            <Fila
              d={d}
              onAbrir={() => {
                setAbierta(d);
                dialogo.current?.showModal();
              }}
            />
          </li>
        ))}
      </ol>
      <p className="mt-3 text-xs text-text-subtle">
        Toca una inversión para ver qué es y, si hay datos, cuánto ha rentado.
      </p>

      <dialog
        ref={dialogo}
        aria-labelledby="inversion-titulo"
        onClose={() => setAbierta(null)}
        onClick={(e) => {
          if (e.target === e.currentTarget) e.currentTarget.close();
        }}
        className="m-auto w-full max-w-xl rounded-xl border border-border-strong bg-surface text-text backdrop:bg-bg/80 max-sm:mb-0 max-sm:max-w-none max-sm:rounded-b-none"
      >
        {abierta?.explicacion && (
          <div className="flex max-h-[88dvh] flex-col gap-4 overflow-y-auto p-5">
            <header className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 id="inversion-titulo" className="text-lg font-semibold">
                  {abierta.titulo}
                </h2>
                <p className="text-xs text-text-muted">
                  {abierta.resumen} · {pct(abierta.porcentaje)} del fondo
                </p>
              </div>
              <button
                type="button"
                onClick={() => dialogo.current?.close()}
                aria-label="Cerrar"
                className="-mt-2 -mr-2 flex size-11 shrink-0 items-center justify-center rounded-md text-text-muted hover:bg-surface-2 hover:text-text"
              >
                <X aria-hidden="true" className="size-5" />
              </button>
            </header>

            <div className="flex flex-col gap-2 text-sm text-text-muted">
              {abierta.explicacion.parrafos.map((p) => (
                <p key={p}>{p}</p>
              ))}
            </div>

            {abierta.renta ? (
              <div className="flex flex-col gap-2 rounded-lg bg-surface-2 p-3">
                <p className="text-xs text-text-subtle">
                  Cuánto ha rentado{abierta.renta.moneda ? ` (en ${abierta.renta.moneda})` : ""}
                </p>
                <dl className="grid grid-cols-3 gap-3">
                  {abierta.renta.periodos.map((p) => (
                    <div key={p.nombre}>
                      <dt className="text-2xs text-text-subtle">{p.nombre}</dt>
                      <dd className="text-lg font-semibold">
                        <Variacion valor={p.valor === null ? null : p.valor / 100} />
                      </dd>
                    </div>
                  ))}
                </dl>
                <p className="text-2xs text-text-subtle">
                  Fuente: {abierta.renta.fuente}. La rentabilidad pasada no asegura la futura.
                </p>
                {abierta.renta.enlace && (
                  <Link
                    href={abierta.renta.enlace}
                    className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-md border border-border-strong px-4 text-sm font-medium hover:bg-surface"
                  >
                    Ver la ficha de este fondo
                    <ArrowUpRight aria-hidden="true" className="size-4" />
                  </Link>
                )}
              </div>
            ) : (
              abierta.explicacion.sinRentabilidad && (
                <p className="rounded-lg bg-surface-2 p-3 text-sm text-text-muted">
                  {abierta.explicacion.sinRentabilidad}
                </p>
              )
            )}

            {abierta.explicacion.datos.length > 0 && (
              <dl className="grid grid-cols-2 gap-x-4 gap-y-3 border-t border-border pt-4">
                {abierta.explicacion.datos.map((d) => (
                  <div key={d.etiqueta}>
                    <dt className="text-2xs text-text-subtle">{d.etiqueta}</dt>
                    <dd className="text-sm font-medium break-words">{d.valor}</dd>
                  </div>
                ))}
              </dl>
            )}
            <p className="text-2xs text-text-subtle">
              Datos de la cartera informada a la CMF. Descripción de Andes según el tipo de
              instrumento y su nombre.
            </p>
          </div>
        )}
      </dialog>
    </>
  );
}
