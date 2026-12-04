"use client";

import { SlidersHorizontal } from "lucide-react";
import { useMemo, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { prepararCartera, sePuedeOptimizar } from "@/lib/calculos/analisis-inversiones";
import { formatearFecha } from "@/lib/format";
import type { Inversion } from "@/lib/inversiones";
import { LineaMercado } from "./LineaMercado";
import type { Elegida } from "./MisInversiones";
import { PortafolioOptimizado } from "./PortafolioOptimizado";
import { useRetornos } from "./useRetornos";

/** Botón para optimizar, su resultado y el CAPM de un portafolio. `children` es la lista de acciones. */
export function Optimizador({
  nombre,
  elegidas,
  children,
}: {
  nombre: string;
  elegidas: readonly Elegida[];
  children: ReactNode;
}) {
  const { datos, reintentar } = useRetornos();
  const [abierto, setAbierto] = useState(false);
  const resultado = useRef<HTMLDivElement>(null);
  // Los precios se refrescan cada rato; el cálculo solo depende de las acciones y sus montos.
  const inversiones = JSON.stringify(elegidas.map((e) => e.inversion));
  const cartera = useMemo(
    () =>
      typeof datos === "string"
        ? null
        : prepararCartera(JSON.parse(inversiones) as Inversion[], datos),
    [datos, inversiones],
  );
  const nombreDe = (clave: string) =>
    elegidas.find((e) => e.inversion.clave === clave)?.accion.nombreCorto ?? clave;
  const posible = cartera !== null && sePuedeOptimizar(cartera);

  const optimizar = () => {
    flushSync(() => setAbierto(true));
    resultado.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    resultado.current?.focus({ preventScroll: true });
  };

  return (
    <div className="flex flex-col gap-5">
      {children}
      {datos === "error" ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-surface px-4 py-3">
          <p className="text-sm text-text-muted">
            La fuente no entregó la historia de los precios.
          </p>
          <button
            type="button"
            onClick={reintentar}
            className="inline-flex h-11 items-center rounded-md border border-border-strong px-4 text-sm font-medium hover:bg-surface-2"
          >
            Reintentar
          </button>
        </div>
      ) : cartera && !posible ? (
        <p className="text-md text-text-muted">
          {cartera.claves.length < 2
            ? "Para optimizar se necesitan dos acciones con al menos un año en la bolsa."
            : "Estas acciones no tienen un año de historia en común, así que no se pueden optimizar juntas."}
        </p>
      ) : (
        !abierto && (
          // En celular queda a mano mientras se recorre la lista.
          <div className="sticky bottom-3 z-10">
            <button
              type="button"
              disabled={!posible}
              onClick={optimizar}
              className="flex h-13 w-full items-center justify-center gap-2 rounded-lg bg-primary px-8 text-md font-semibold text-primary-foreground shadow-[0_4px_16px_oklch(0_0_0/0.3)] transition-colors hover:bg-primary/90 disabled:bg-surface-3 disabled:text-text-muted md:w-auto"
            >
              <SlidersHorizontal aria-hidden="true" className="size-5" />
              Optimizar portafolio
            </button>
          </div>
        )
      )}
      {cartera && cartera.nuevas.length > 0 && (
        <p className="text-sm text-text-muted">
          El cálculo no incluye a {cartera.nuevas.map(nombreDe).join(", ")}: menos de un año en la
          bolsa o le faltan precios.
        </p>
      )}
      {cartera && posible && abierto && (
        <div ref={resultado} tabIndex={-1} className="scroll-mt-24 outline-none">
          <PortafolioOptimizado
            cartera={cartera}
            nombre={nombre}
            total={elegidas
              .filter((e) => cartera.claves.includes(e.inversion.clave))
              .reduce((s, e) => s + (e.inversion.monto ?? 0), 0)}
            nombreDe={nombreDe}
          />
        </div>
      )}
      {cartera && typeof datos !== "string" && cartera.claves.length > 0 && (
        <>
          <LineaMercado claves={cartera.claves} datos={datos} nombreDe={nombreDe} />
          <p className="text-xs text-text-subtle">
            Calculado con precios semanales de Yahoo Finance hasta el {formatearFecha(datos.hasta)}.
            Describe lo que ya pasó: no proyecta rentabilidades ni recomienda comprar o vender.
          </p>
        </>
      )}
    </div>
  );
}
