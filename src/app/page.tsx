import { redirect } from "next/navigation";
import { MERCADOS, MERCADO_POR_DEFECTO } from "@/config/mercados";

/**
 * Respaldo: normalmente `proxy.ts` ya redirigió "/" al último mercado visitado.
 * Si no hay cookie (o el proxy no corrió), se va al mercado por defecto.
 */
export default function Inicio() {
  redirect(MERCADOS[MERCADO_POR_DEFECTO].ruta);
}
