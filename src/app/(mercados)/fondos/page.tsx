import type { Metadata } from "next";
import { Suspense } from "react";
import { DatosGaleria } from "@/components/fondos/DatosGaleria";
import { IrAlBuscador } from "@/components/fondos/IrAlBuscador";
import { EsqueletoMercado } from "@/components/mercado/EsqueletoMercado";

export const metadata: Metadata = {
  title: "Fondos mutuos",
  description:
    "Cuánto ha rentado cada fondo mutuo chileno y qué tiene dentro: ranking por periodo, rentabilidad de su valor cuota, sus acciones en un mapa de calor, su deuda y su parecido con el IPSA.",
};

export default function PaginaFondos() {
  return (
    <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-4 px-4 pt-3 pb-10 md:px-6 md:pt-6">
      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-2xl font-semibold text-text md:text-3xl">Fondos mutuos</h1>
          <IrAlBuscador />
        </div>
        <p className="max-w-3xl text-md text-text-muted">
          Cuánto ha rentado cada fondo chileno y qué tiene dentro. Elige uno para ver su
          rentabilidad, sus acciones en el mapa de calor, cómo es su deuda y cuánto se parece al
          IPSA.
        </p>
      </div>
      <Suspense fallback={<EsqueletoMercado />}>
        <DatosGaleria />
      </Suspense>
    </div>
  );
}
