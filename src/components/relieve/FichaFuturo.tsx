"use client";

import { ExternalLink, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { BotonInversion } from "@/components/inversiones/BotonInversion";
import { Sparkline } from "@/components/mercado/Sparkline";
import { Variacion } from "@/components/mercado/Variacion";
import { enlaceYahoo } from "@/config/enlaces";
import { GRUPO_TECNOLOGICAS } from "@/config/futuros";
import type { TarjetaIndicador } from "@/lib/datos/indicadores";
import { formatearMomento, formatearNumero, formatearPrecio } from "@/lib/format";

/** Ficha de un futuro. Se abre al tocar cualquier enlace con `data-futuro`. */
export function FichaFuturo({
  tarjetas,
  ahora,
}: {
  tarjetas: readonly TarjetaIndicador[];
  ahora: number;
}) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const [codigo, setCodigo] = useState<string | null>(null);
  const t = tarjetas.find((x) => x.codigo === codigo);

  useEffect(() => {
    const abrir = (e: MouseEvent) => {
      if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      const enlace = e.target instanceof Element ? e.target.closest("[data-futuro]") : null;
      const elegido = enlace?.getAttribute("data-futuro");
      if (!elegido) return;
      e.preventDefault();
      setCodigo(elegido);
      dialogo.current?.showModal();
    };
    document.addEventListener("click", abrir);
    return () => document.removeEventListener("click", abrir);
  }, []);

  return (
    <dialog
      ref={dialogo}
      aria-labelledby="ficha-futuro-titulo"
      onClose={() => setCodigo(null)}
      onClick={(e) => {
        if (e.target === e.currentTarget) e.currentTarget.close();
      }}
      className="m-auto w-full max-w-xl rounded-xl border border-border-strong bg-surface text-text backdrop:bg-bg/80 max-sm:mb-0 max-sm:max-w-none max-sm:rounded-b-none"
    >
      {t && (
        <div className="flex flex-col gap-4 p-5">
          <header className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 id="ficha-futuro-titulo" className="text-lg font-semibold">
                {t.nombre}
              </h2>
              <p className="text-xs text-text-muted">
                {t.grupo === GRUPO_TECNOLOGICAS ? "Acción" : "Futuro"} · {t.detalle}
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
          <p className="flex flex-wrap items-baseline gap-x-3">
            <span className="text-3xl font-semibold tracking-tight tabular-nums">
              {t.valor === null
                ? "—"
                : t.unidad === "USD"
                  ? formatearPrecio(t.valor, "USD", t.decimales)
                  : formatearNumero(t.valor, t.decimales, t.decimales)}
            </span>
            <span className="text-md">
              <Variacion valor={t.variacion} motivo={t.motivo} />
              <span className="ml-1.5 text-xs text-text-subtle">desde el último cierre</span>
            </span>
          </p>
          {t.grupo === GRUPO_TECNOLOGICAS && (
            <BotonInversion mercado="internacional" ticker={t.codigo} largo />
          )}
          {t.trayectoria && (
            <Sparkline valores={t.trayectoria} ancho={480} alto={140} className="h-auto w-full" />
          )}
          {t.hora && (
            <p className="text-xs text-text-muted">
              Último dato: {formatearMomento(t.hora, ahora)}
            </p>
          )}
          <a
            href={enlaceYahoo(t.codigo)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md border border-border-strong px-4 text-sm font-medium hover:bg-surface-2"
          >
            Ver en Yahoo Finance
            <ExternalLink aria-hidden="true" className="size-4 text-text-muted" />
          </a>
        </div>
      )}
    </dialog>
  );
}
