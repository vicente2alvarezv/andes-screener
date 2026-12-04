"use client";

import { X } from "lucide-react";
import { EnlaceAccion } from "@/components/mercado/EnlaceAccion";
import { Panel } from "@/components/mercado/Panel";
import { Variacion } from "@/components/mercado/Variacion";
import { MERCADOS, type MercadoId } from "@/config/mercados";
import type { FilaFicha } from "@/lib/datos/filas";
import { formatearNumero, formatearPorcentaje, formatearPrecio } from "@/lib/format";
import {
  cambiarInversion,
  cambiarMonto,
  leerMonto,
  type ClaveInversion,
  type Inversion,
} from "@/lib/inversiones";
import { AnalisisRiesgo } from "./AnalisisRiesgo";
import { useInversiones } from "./BotonInversion";
import { Buscador } from "./Buscador";

export type AccionInversion = Pick<
  FilaFicha,
  "ticker" | "simbolo" | "nombre" | "precio" | "variacion" | "aproximada" | "motivo"
> & { clave: ClaveInversion; mercado: MercadoId; nombreCorto: string };

const PASOS = [
  ["Busca", "Escribe el nombre de una empresa en la lupa, por ejemplo Nvidia o Falabella."],
  ["Agrega", "Toca “Agregar”. También sale ese botón al tocar una acción en los mapas."],
  ["Mira tu riesgo", "Con dos o más acciones ves cuánto se compensan entre ellas."],
] as const;

function ComoAgregar() {
  return (
    <section aria-label="Cómo agregar acciones">
      <h2 className="text-lg font-semibold text-text">Cómo agregar acciones</h2>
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

function Fila({
  accion,
  inversion,
  total,
}: {
  accion: AccionInversion;
  inversion: Inversion;
  total: number;
}) {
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

/** Buscador, lista y riesgo de las acciones que cada persona eligió en su dispositivo. */
export function MisInversiones({ acciones }: { acciones: readonly AccionInversion[] }) {
  const lista = useInversiones();
  const elegidas = (lista ?? []).flatMap((inversion) => {
    const accion = acciones.find((a) => a.clave === inversion.clave);
    return accion ? [{ inversion, accion }] : [];
  });
  const total = elegidas.reduce((s, e) => s + (e.inversion.monto ?? 0), 0);

  return (
    <div className="flex flex-col gap-6">
      <div className="max-w-2xl">
        <Buscador acciones={acciones} />
      </div>
      {lista === null ? (
        <div
          aria-busy="true"
          aria-label="Cargando tu lista"
          className="h-48 animate-pulse rounded-lg bg-surface-2"
        />
      ) : elegidas.length === 0 ? (
        <ComoAgregar />
      ) : (
        <>
          <Panel
            titulo={`${elegidas.length} ${elegidas.length === 1 ? "acción" : "acciones"} en tu lista`}
            acciones={
              total > 0 && (
                <span className="text-sm text-text-muted tabular-nums">
                  Total {formatearPrecio(total, "CLP", 0)}
                </span>
              )
            }
          >
            <ul className="-my-2.5">
              {elegidas.map((e) => (
                <Fila key={e.inversion.clave} {...e} total={total} />
              ))}
            </ul>
          </Panel>
          <AnalisisRiesgo elegidas={elegidas} />
        </>
      )}
    </div>
  );
}
