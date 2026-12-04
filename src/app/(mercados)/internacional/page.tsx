import type { Metadata } from "next";
import { Suspense } from "react";
import { DatosMercado } from "@/components/mercado/DatosMercado";
import { EsqueletoMercado } from "@/components/mercado/EsqueletoMercado";
import { PaginaMercado } from "@/components/mercado/PaginaMercado";

export const metadata: Metadata = {
  title: "Mercado de Estados Unidos",
  description:
    "Las mayores empresas de Estados Unidos: mapa de calor, rankings, noticias y screener.",
};

export default function PaginaInternacional({ searchParams }: PageProps<"/internacional">) {
  return (
    <PaginaMercado mercado="internacional">
      <Suspense fallback={<EsqueletoMercado />}>
        <DatosMercado mercado="internacional" searchParams={searchParams} />
      </Suspense>
    </PaginaMercado>
  );
}
