import type { Metadata } from "next";
import { Suspense } from "react";
import { DatosFuturos } from "@/components/mercado/DatosFuturos";
import { EsqueletoMercado } from "@/components/mercado/EsqueletoMercado";

export const metadata: Metadata = {
  title: "Futuros de Estados Unidos",
  description:
    "Cómo se mueven los futuros del S&P 500, Nasdaq y Dow Jones, y las acciones de EE.UU. cuando la bolsa está cerrada.",
};

export default function PaginaFuturos() {
  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 pt-6 pb-10 md:px-6 md:pt-8">
      <h1 className="text-2xl font-semibold tracking-tight text-text md:text-3xl">
        Futuros de Estados Unidos
      </h1>
      <p className="mt-3 max-w-3xl text-md text-text-muted">
        <strong className="font-medium text-text">¿Qué es esto?</strong> Un futuro es un acuerdo
        para comprar o vender algo más adelante a un precio que se fija hoy. Los de la bolsa de
        EE.UU. se transan casi las 24 horas, de domingo en la tarde a viernes, así que muestran
        hacia dónde se mueven los precios cuando la bolsa está cerrada. No aseguran cómo va a abrir.
      </p>
      <div className="mt-5">
        <Suspense fallback={<EsqueletoMercado />}>
          <DatosFuturos />
        </Suspense>
      </div>
    </div>
  );
}
