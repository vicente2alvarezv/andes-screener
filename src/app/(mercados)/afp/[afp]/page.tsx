import type { Metadata } from "next";
import { Suspense } from "react";
import { DatosAfpDetalle } from "@/components/afp/DatosAfpDetalle";
import { TarjetaCumbre } from "@/components/inversiones/Cumbre";
import { EsqueletoMercado } from "@/components/mercado/EsqueletoMercado";

export const metadata: Metadata = {
  title: "AFP",
  description:
    "Los cinco fondos de una AFP: valor cuota, patrimonio, rentabilidad real y en qué invierte cada uno, con datos de la Superintendencia de Pensiones.",
};

async function Contenido({ params }: { params: Promise<{ afp: string }> }) {
  const { afp } = await params;
  return <DatosAfpDetalle id={afp} />;
}

export default function PaginaUnaAfp({ params }: { params: Promise<{ afp: string }> }) {
  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 pt-3 pb-10 md:px-6 md:pt-6">
      <Suspense fallback={<EsqueletoMercado />}>
        <Contenido params={params} />
      </Suspense>
      <TarjetaCumbre className="mt-6" />
    </div>
  );
}
