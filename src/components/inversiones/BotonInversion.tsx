"use client";

import { Check, Plus } from "lucide-react";
import { useSyncExternalStore } from "react";
import type { MercadoId } from "@/config/mercados";
import {
  cambiarInversion,
  claveInversion,
  obtenerInversiones,
  suscribirInversiones,
  type Inversion,
} from "@/lib/inversiones";
import { cn } from "@/lib/utils";

const enServidor = () => null;

/** Lista guardada en este navegador; `null` mientras la página no termina de cargar. */
export function useInversiones(): readonly Inversion[] | null {
  return useSyncExternalStore<readonly Inversion[] | null>(
    suscribirInversiones,
    obtenerInversiones,
    enServidor,
  );
}

/** Agrega o quita una acción de "Mis inversiones". Con `largo` dice el nombre de la lista. */
export function BotonInversion({
  mercado,
  ticker,
  largo = false,
}: {
  mercado: MercadoId;
  ticker: string;
  largo?: boolean;
}) {
  const clave = claveInversion(mercado, ticker);
  const agregada = useInversiones()?.some((i) => i.clave === clave) ?? false;
  const Icono = agregada ? Check : Plus;
  const texto = largo
    ? agregada
      ? "En Mis inversiones · Quitar"
      : "Agregar a Mis inversiones"
    : agregada
      ? "Agregada"
      : "Agregar";
  return (
    <button
      type="button"
      aria-label={
        largo ? undefined : `${ticker}: ${agregada ? "quitar de" : "agregar a"} Mis inversiones`
      }
      onClick={() => cambiarInversion(clave)}
      className={cn(
        "inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-md px-3.5 text-sm font-semibold transition-colors",
        agregada
          ? "border border-border-strong text-text hover:bg-surface-2"
          : "bg-primary text-primary-foreground hover:bg-primary/90",
      )}
    >
      <Icono aria-hidden="true" className="size-4" strokeWidth={2.5} />
      {texto}
    </button>
  );
}
