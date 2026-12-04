"use client";

import { Check, Plus } from "lucide-react";
import type { MercadoId } from "@/config/mercados";
import { cambiarInversion, claveInversion, portafolioActivo } from "@/lib/inversiones";
import { cn } from "@/lib/utils";
import { usePortafolios } from "./usePortafolios";

/** Agrega o quita una acción del portafolio que se está usando. Con `largo` dice dónde. */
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
  const portafolios = usePortafolios();
  const agregada =
    portafolios !== null &&
    portafolioActivo(portafolios).inversiones.some((i) => i.clave === clave);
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
