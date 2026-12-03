import type { Metadata } from "next";
import { Suspense } from "react";
import { DatosMercado } from "@/components/mercado/DatosMercado";
import { EsqueletoMercado } from "@/components/mercado/EsqueletoMercado";
import { PaginaMercado } from "@/components/mercado/PaginaMercado";

export const metadata: Metadata = {
  title: "Mercado chileno",
  description:
    "Acciones de la Bolsa de Santiago: mapa de calor, rankings y screener del MSCI IPSA.",
};

export default function PaginaChile({ searchParams }: PageProps<"/chile">) {
  return (
    <PaginaMercado mercado="chile">
      <Suspense fallback={<EsqueletoMercado />}>
        <DatosMercado mercado="chile" searchParams={searchParams} />
      </Suspense>
    </PaginaMercado>
  );
}
