import type { Metadata } from "next";
import { Suspense } from "react";
import { AvisoCumbre } from "@/components/inversiones/AvisoCumbre";
import { DatosFuturos } from "@/components/mercado/DatosFuturos";
import { EsqueletoMercado } from "@/components/mercado/EsqueletoMercado";

export const metadata: Metadata = {
  title: "Futuros de Estados Unidos",
  description:
    "Cómo se mueven los futuros del S&P 500, Nasdaq y Dow Jones, y las acciones de EE.UU. cuando la bolsa está cerrada.",
};

export default function PaginaFuturos() {
  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 pt-3 pb-10 md:px-6 md:pt-6">
      <h1 className="sr-only">Futuros de Estados Unidos</h1>
      <Suspense fallback={<EsqueletoMercado />}>
        <DatosFuturos />
      </Suspense>
      <AvisoCumbre variante="mercado" className="mt-6" />
    </div>
  );
}
