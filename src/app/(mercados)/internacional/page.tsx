import type { Metadata } from "next";
import { PaginaMercado } from "@/components/mercado/PaginaMercado";

export const metadata: Metadata = {
  title: "Mercado internacional",
  description: "Las mayores empresas del S&P 500 y del Nasdaq: mapa de calor, rankings y screener.",
};

export default function PaginaInternacional() {
  return <PaginaMercado mercado="internacional" />;
}
