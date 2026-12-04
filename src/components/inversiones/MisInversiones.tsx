"use client";

import { X } from "lucide-react";
import { EnlaceAccion } from "@/components/mercado/EnlaceAccion";
import { claseVariacion, Variacion } from "@/components/mercado/Variacion";
import { MERCADOS, type MercadoId } from "@/config/mercados";
import { cambioUltimaJornada } from "@/lib/calculos/analisis-inversiones";
import type { FilaFicha } from "@/lib/datos/filas";
import {
  formatearNumero,
  formatearPorcentaje,
  formatearPrecio,
  formatearVariacion,
} from "@/lib/format";
import {
  cambiarInversion,
  cambiarMonto,
  leerMonto,
  portafolioActivo,
  type ClaveInversion,
  type Inversion,
} from "@/lib/inversiones";
import { cn } from "@/lib/utils";
import { Buscador } from "./Buscador";
import { Optimizador } from "./Optimizador";
import { SelectorPortafolio } from "./SelectorPortafolio";
import { usePortafolios } from "./usePortafolios";

export type AccionInversion = Pick<
  FilaFicha,
  "ticker" | "simbolo" | "nombre" | "precio" | "variacion" | "aproximada" | "motivo"
> & { clave: ClaveInversion; mercado: MercadoId; nombreCorto: string };

export interface Elegida {
  inversion: Inversion;
  accion: AccionInversion;
}

const PASOS = [
  ["Agrega acciones", "Búscalas en la lupa, por ejemplo Nvidia o Falabella, y toca “Agregar”."],
  ["Pon cuánto tienes", "El monto en pesos de cada una. Es opcional."],
  ["Optimiza", "Con dos o más acciones puedes ver cómo bajar el riesgo del portafolio."],
] as const;

function ComoEmpezar() {
  return (
    <section aria-label="Cómo crear tu portafolio">
      <h2 className="text-lg font-semibold text-text">Crea tu portafolio en tres pasos</h2>
      <ol className="mt-3 grid gap-x-8 gap-y-4 md:grid-cols-3">
        {PASOS.map(([titulo, texto], i) => (
          <li key={titulo} className="flex gap-3">
            <span
              aria-hidden="true"
              className="flex size-7 shrink-0 items-center justify-center rounded-full bg-accent-soft text-sm font-semibold text-primary"
            >
              {i + 1}
            </span>
            <span>
              <span className="block text-md font-medium text-text">{titulo}</span>
              <span className="block text-sm text-text-muted">{texto}</span>
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Total del portafolio y cuánto cambió en la última jornada. */
function Resumen({ elegidas, dolar }: { elegidas: readonly Elegida[]; dolar: number | null }) {
  const total = elegidas.reduce((s, e) => s + (e.inversion.monto ?? 0), 0);
  if (total === 0) return null;
  const cambio = cambioUltimaJornada(
    elegidas.map(({ inversion, accion }) => ({
      monto: inversion.monto,
      variacion: accion.variacion,
      enDolares: accion.mercado === "internacional",
    })),
    dolar,
  );
  return (
    <div>
      <p className="text-4xl font-semibold tracking-tight text-text tabular-nums">
        {formatearPrecio(total, "CLP", 0)}
      </p>
      {cambio && (
        <p className="mt-1 text-md text-text-muted tabular-nums">
          <span className={cn("font-medium", claseVariacion(cambio.variacion))}>
            {cambio.cambio < 0 ? "−" : "+"}
            {formatearPrecio(Math.abs(cambio.cambio), "CLP", 0)} (
            {formatearVariacion(cambio.variacion)})
          </span>{" "}
          en la última jornada
        </p>
      )}
    </div>
  );
}

function Fila({ accion, inversion, total }: Elegida & { total: number }) {
  const { clave, monto } = inversion;
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-2 border-b border-border py-2.5 last:border-b-0 md:grid-cols-[minmax(0,1fr)_16rem_7rem_auto] md:gap-x-6">
      <EnlaceAccion
        ticker={accion.ticker}
        simbolo={accion.simbolo}
        className="flex min-h-11 flex-col justify-center hover:no-underline"
      >
        <span className="truncate text-md font-semibold text-text">{accion.nombreCorto}</span>
        <span className="truncate text-xs text-text-muted">
          {accion.ticker} · {MERCADOS[accion.mercado].nombre}
        </span>
      </EnlaceAccion>
      <span className="text-right md:order-3">
        <span className="block text-sm font-medium text-text tabular-nums">
          {accion.precio === null
            ? "—"
            : formatearPrecio(accion.precio, MERCADOS[accion.mercado].moneda)}
        </span>
        <Variacion
          valor={accion.variacion}
          aproximada={accion.aproximada}
          motivo={accion.motivo}
          className="text-sm"
        />
      </span>
      <button
        type="button"
        aria-label={`Quitar ${accion.nombreCorto}`}
        onClick={() => cambiarInversion(clave)}
        className="-mr-2 flex size-11 items-center justify-center rounded-md text-text-subtle hover:bg-surface-2 hover:text-text md:order-4"
      >
        <X aria-hidden="true" className="size-4.5" />
      </button>
      <label className="col-span-3 flex items-center gap-2 text-sm text-text-muted md:order-2 md:col-span-1">
        <span className="shrink-0">Tengo $</span>
        <input
          type="text"
          inputMode="numeric"
          autoComplete="off"
          placeholder="Monto (opcional)"
          aria-label={`Cuánto tienes en ${accion.nombreCorto}, en pesos`}
          value={monto === null ? "" : formatearNumero(monto)}
          onChange={(e) => cambiarMonto(clave, leerMonto(e.target.value))}
          className="h-11 w-full max-w-40 min-w-0 rounded-md border border-border bg-bg px-3 text-[16px] text-text tabular-nums placeholder:text-sm placeholder:text-text-subtle"
        />
        {monto !== null && total > 0 && (
          <span className="tabular-nums">{formatearPorcentaje(monto / total, 0)}</span>
        )}
      </label>
    </li>
  );
}

/** Portafolios de la persona, en su dispositivo: buscador, acciones, optimizador y CAPM. */
export function MisInversiones({
  acciones,
  dolar,
}: {
  acciones: readonly AccionInversion[];
  /** Variación del dólar en la última jornada. */
  dolar: number | null;
}) {
  const portafolios = usePortafolios();
  if (portafolios === null) {
    return (
      <div
        aria-busy="true"
        aria-label="Cargando tus portafolios"
        className="h-64 animate-pulse rounded-lg bg-surface-2"
      />
    );
  }
  const activo = portafolioActivo(portafolios);
  const elegidas = activo.inversiones.flatMap((inversion) => {
    const accion = acciones.find((a) => a.clave === inversion.clave);
    return accion ? [{ inversion, accion }] : [];
  });
  const total = elegidas.reduce((s, e) => s + (e.inversion.monto ?? 0), 0);

  return (
    <div className="flex flex-col gap-5">
      <SelectorPortafolio portafolios={portafolios} />
      <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between lg:gap-12">
        <Resumen elegidas={elegidas} dolar={dolar} />
        <div className="w-full max-w-2xl">
          <Buscador key={activo.id} acciones={acciones} />
        </div>
      </div>
      {elegidas.length === 0 ? (
        <ComoEmpezar />
      ) : (
        <Optimizador key={activo.id} nombre={activo.nombre} elegidas={elegidas}>
          <ul
            aria-label={`Acciones de ${activo.nombre}`}
            className="rounded-lg border border-border bg-surface px-4 py-1"
          >
            {elegidas.map((e) => (
              <Fila key={e.inversion.clave} {...e} total={total} />
            ))}
          </ul>
        </Optimizador>
      )}
    </div>
  );
}
