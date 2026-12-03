import type { ReactNode } from "react";
import { IconoMercado } from "@/components/layout/IconoMercado";
import { SelectorPeriodo } from "@/components/mercado/SelectorPeriodo";
import { MERCADOS, type MercadoId } from "@/config/mercados";

function Encabezado({ mercado }: { mercado: MercadoId }) {
  const { titulo, bolsas, indicePrincipal, moneda } = MERCADOS[mercado];
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <p className="flex items-center gap-2 text-xs font-medium text-text-subtle">
          <IconoMercado mercado={mercado} />
          <span>
            {bolsas} · {indicePrincipal} · {moneda}
          </span>
        </p>
        <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-text md:text-3xl">
          {titulo}
        </h1>
      </div>
      <SelectorPeriodo />
    </div>
  );
}

/** Estructura común de los mercados: mismo layout, solo cambian los datos. */
export function PaginaMercado({ mercado, children }: { mercado: MercadoId; children: ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 pt-6 pb-10 md:px-6 md:pt-8">
      <Encabezado mercado={mercado} />
      <div className="mt-5">{children}</div>
    </div>
  );
}
