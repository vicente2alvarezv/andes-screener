import type { Metadata } from "next";
import { Suspense } from "react";
import { DatosFondo } from "@/components/fondos/DatosFondo";
import { EsqueletoMercado } from "@/components/mercado/EsqueletoMercado";

export const metadata: Metadata = {
  title: "Fondo mutuo",
  description:
    "Las acciones de un fondo mutuo chileno en un mapa de calor, su mezcla por tipo de instrumento y su comparación con el IPSA.",
};

async function Contenido({ params }: { params: Promise<{ run: string }> }) {
  const { run } = await params;
  return <DatosFondo run={run} />;
}

export default function PaginaFondo({ params }: { params: Promise<{ run: string }> }) {
  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 pt-3 pb-10 md:px-6 md:pt-6">
      <Suspense fallback={<EsqueletoMercado />}>
        <Contenido params={params} />
      </Suspense>
    </div>
  );
}
