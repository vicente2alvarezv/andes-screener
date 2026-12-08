import type { ReactNode } from "react";
import { AvisoCumbre } from "@/components/inversiones/AvisoCumbre";
import { SelectorPeriodo } from "@/components/mercado/SelectorPeriodo";
import { MERCADOS, type MercadoId } from "@/config/mercados";

/** Estructura común de los mercados: mismo layout, solo cambian los datos. */
export function PaginaMercado({ mercado, children }: { mercado: MercadoId; children: ReactNode }) {
  return (
    <div className="relative mx-auto w-full max-w-[1440px] px-4 pt-3 pb-24 md:px-6 md:pt-6 md:pb-10">
      {/* El título visible es el titular con datos; este queda fijo para buscadores y lectores. */}
      <h1 className="sr-only">{MERCADOS[mercado].titulo}</h1>
      {/* En celular, fijo abajo, al alcance del pulgar: todo cambia a la vista. */}
      <div className="max-md:fixed max-md:inset-x-0 max-md:bottom-0 max-md:z-30 max-md:border-t max-md:border-border max-md:bg-bg max-md:px-3 max-md:pt-2 max-md:pb-[calc(0.5rem+env(safe-area-inset-bottom))] md:mb-5 xl:absolute xl:top-6 xl:right-6 xl:z-10 xl:mb-0">
        <SelectorPeriodo />
      </div>
      {children}
      <AvisoCumbre variante="mercado" className="mt-6" />
    </div>
  );
}
