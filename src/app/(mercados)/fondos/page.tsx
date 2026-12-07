import type { Metadata } from "next";
import { Suspense } from "react";
import { DatosGaleria } from "@/components/fondos/DatosGaleria";
import { EsqueletoMercado } from "@/components/mercado/EsqueletoMercado";

export const metadata: Metadata = {
  title: "Fondos mutuos",
  description:
    "Qué hay dentro de cada fondo mutuo chileno: sus acciones en un mapa de calor con la variación de hoy, su mezcla por tipo de instrumento y su parecido con el IPSA.",
};

export default function PaginaFondos() {
  return (
    <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-4 px-4 pt-3 pb-10 md:px-6 md:pt-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold text-text md:text-3xl">Fondos mutuos</h1>
        <p className="max-w-3xl text-md text-text-muted">
          Qué hay dentro de cada fondo chileno. Elige uno para ver sus acciones en el mapa de calor,
          en qué invierte y cuánto se parece al IPSA.
        </p>
      </div>
      <Suspense fallback={<EsqueletoMercado />}>
        <DatosGaleria />
      </Suspense>
    </div>
  );
}
