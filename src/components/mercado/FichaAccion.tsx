"use client";

import { ExternalLink, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { BotonInversion } from "@/components/inversiones/BotonInversion";
import { enlaceGoogle, enlaceYahoo } from "@/config/enlaces";
import type { MercadoId } from "@/config/mercados";
import type { FilaFicha } from "@/lib/datos/filas";
import {
  formatearMontoAbreviado,
  formatearNumero,
  formatearPorcentaje,
  formatearPrecio,
  formatearSigma,
} from "@/lib/format";
import type { MonedaNativa, Punto } from "@/types/mercado";
import { GraficoLinea } from "./GraficoLinea";
import { PrecioVivo, VariacionViva } from "./PreciosEnVivo";

function Historia({
  mercado,
  ticker,
  moneda,
}: {
  mercado: MercadoId;
  ticker: string;
  moneda: MonedaNativa;
}) {
  const [puntos, setPuntos] = useState<Punto[] | "cargando" | "error">("cargando");
  useEffect(() => {
    const control = new AbortController();
    const url = `/api/historia?${new URLSearchParams({ mercado, accion: ticker })}`;
    fetch(url, { signal: control.signal })
      .then(async (r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        setPuntos(((await r.json()) as { puntos: Punto[] }).puntos);
      })
      .catch(() => {
        if (!control.signal.aborted) setPuntos("error");
      });
    return () => control.abort();
  }, [mercado, ticker]);

  if (puntos === "cargando") {
    return <div aria-busy="true" className="h-64 animate-pulse rounded-md bg-surface-2" />;
  }
  if (puntos === "error" || puntos.length < 2) {
    return <p className="text-sm text-text-muted">La fuente no entregó el historial.</p>;
  }
  return (
    <GraficoLinea
      puntos={puntos}
      moneda={moneda}
      etiqueta={`Precio de ${ticker}, últimos 90 días`}
    />
  );
}

const ES_DE_EMPRESA = new Set(["Capitalización", "Precio / utilidad"]);

interface FichaAccionProps {
  mercado: MercadoId;
  moneda: MonedaNativa;
  periodo: string;
  filas: readonly FilaFicha[];
}

/**
 * Ficha de una acción. Se abre al tocar cualquier enlace con `data-accion` (mapa de calor, rankings,
 * tabla o noticias). Sin JavaScript, o con Ctrl/Cmd + clic, ese enlace lleva directo a Yahoo.
 */
export function FichaAccion({ mercado, moneda, periodo, filas }: FichaAccionProps) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const [ticker, setTicker] = useState<string | null>(null);
  const fila = filas.find((f) => f.ticker === ticker);

  useEffect(() => {
    const abrir = (e: MouseEvent) => {
      if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      const enlace = e.target instanceof Element ? e.target.closest("[data-accion]") : null;
      const elegido = enlace?.getAttribute("data-accion");
      // Puede haber una ficha por mercado en la página: abre la que conoce la acción.
      if (!elegido || !filas.some((f) => f.ticker === elegido)) return;
      e.preventDefault();
      setTicker(elegido);
      dialogo.current?.showModal();
    };
    document.addEventListener("click", abrir);
    return () => document.removeEventListener("click", abrir);
  }, [filas]);

  const google = fila ? enlaceGoogle(fila.ticker, fila.bolsa) : null;
  const datos = fila
    ? [
        ["Capitalización", fila.capitalizacion, (v: number) => formatearMontoAbreviado(v, moneda)],
        ["Precio / utilidad", fila.pu, (v: number) => formatearNumero(v, 1, 1)],
        ["Dividendos al año", fila.dividendYield, (v: number) => formatearPorcentaje(v, 1)],
        ["Sorpresa", fila.sorpresa, formatearSigma],
        ["Mínimo 52 semanas", fila.minimo52, (v: number) => formatearPrecio(v, moneda)],
        ["Máximo 52 semanas", fila.maximo52, (v: number) => formatearPrecio(v, moneda)],
        // Un ETF no es una empresa: no tiene capitalización ni utilidades propias (D57).
      ].filter(([titulo]) => fila.tipo !== "etf" || !ES_DE_EMPRESA.has(titulo as string))
    : [];

  return (
    <dialog
      ref={dialogo}
      aria-labelledby={`ficha-titulo-${mercado}`}
      onClose={() => setTicker(null)}
      onClick={(e) => {
        // Un toque fuera del contenido cierra la ficha.
        if (e.target === e.currentTarget) e.currentTarget.close();
      }}
      className="m-auto w-full max-w-xl rounded-xl border border-border-strong bg-surface text-text backdrop:bg-bg/80 max-sm:mb-0 max-sm:max-w-none max-sm:rounded-b-none"
    >
      {fila && (
        <div className="flex max-h-[88dvh] flex-col gap-4 overflow-y-auto p-5">
          <header className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 id={`ficha-titulo-${mercado}`} className="text-lg font-semibold">
                {fila.nombre}
              </h2>
              <p className="text-xs text-text-muted">
                {fila.ticker} · {fila.sector}
              </p>
              {fila.descripcion && (
                <p className="mt-2 text-sm text-text-muted">{fila.descripcion}</p>
              )}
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
          <p className="flex flex-wrap items-baseline gap-x-3">
            <span className="text-3xl font-semibold tracking-tight">
              <PrecioVivo
                simbolo={fila.simbolo}
                precio={fila.precio}
                hora={fila.horaPrecio}
                moneda={moneda}
              />
            </span>
            <span className="text-md">
              <VariacionViva
                simbolo={fila.simbolo}
                precio={fila.precio}
                hora={fila.horaPrecio}
                valor={fila.variacion}
                aproximada={fila.aproximada}
                motivo={fila.motivo}
              />
              <span className="ml-1.5 text-xs text-text-subtle">{periodo.toLowerCase()}</span>
            </span>
          </p>
          <BotonInversion mercado={mercado} ticker={fila.ticker} largo />
          <Historia key={fila.ticker} mercado={mercado} ticker={fila.ticker} moneda={moneda} />
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 border-t border-border pt-4 sm:grid-cols-3">
            {datos.map(([titulo, valor, formato]) => (
              <div key={titulo as string}>
                <dt className="text-2xs text-text-subtle">{titulo as string}</dt>
                <dd className="text-sm font-medium">
                  {valor === null ? "—" : (formato as (v: number) => string)(valor as number)}
                </dd>
              </div>
            ))}
          </dl>
          <div className="flex flex-col gap-2 sm:flex-row">
            {[
              ["Ver en Yahoo Finance", enlaceYahoo(fila.simbolo)],
              ...(google ? [["Ver en Google Finance", google]] : []),
            ].map(([texto, href]) => (
              <a
                key={texto}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md border border-border-strong px-4 text-sm font-medium hover:bg-surface-2 sm:flex-1"
              >
                {texto}
                <ExternalLink aria-hidden="true" className="size-4 text-text-muted" />
              </a>
            ))}
          </div>
        </div>
      )}
    </dialog>
  );
}
