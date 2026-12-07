import type { Metadata } from "next";
import { Suspense } from "react";
import { DatosAfp } from "@/components/afp/DatosAfp";
import { EsqueletoMercado } from "@/components/mercado/EsqueletoMercado";

export const metadata: Metadata = {
  title: "AFP",
  description:
    "Las 7 AFP de Chile y sus fondos A a E: cuánto administran, su rentabilidad real y en qué invierten, con datos de la Superintendencia de Pensiones.",
};

export default function PaginaAfp() {
  return (
    <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-4 px-4 pt-3 pb-10 md:px-6 md:pt-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold text-text md:text-3xl">AFP</h1>
        <p className="max-w-3xl text-md text-text-muted">
          Las 7 AFP y sus fondos A a E: cuánto administran, cuánto han rentado y en qué invierten.
          Elige una para ver el detalle de sus fondos.
        </p>
      </div>
      <Suspense fallback={<EsqueletoMercado />}>
        <DatosAfp />
      </Suspense>
    </div>
  );
}
