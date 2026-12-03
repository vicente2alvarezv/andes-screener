import type { Metadata } from "next";
import { PaginaMercado } from "@/components/mercado/PaginaMercado";

export const metadata: Metadata = {
  title: "Mercado chileno",
  description:
    "Acciones de la Bolsa de Santiago: mapa de calor, rankings y screener del MSCI IPSA.",
};

export default function PaginaChile() {
  return <PaginaMercado mercado="chile" />;
}
