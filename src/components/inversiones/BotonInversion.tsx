import { type MercadoId } from "@/config/mercados";
import { claveInversion } from "@/lib/inversiones";
import { TarjetaCumbre } from "./Cumbre";

/** En cada ficha de acción: la tarjeta "Llévalo a Cumbre", que la agrega al portafolio activo. */
export function BotonInversion({
  mercado,
  ticker,
}: {
  mercado: MercadoId;
  ticker: string;
  /** Se mantiene por compatibilidad con las fichas; hoy siempre se ve la tarjeta completa. */
  largo?: boolean;
}) {
  return <TarjetaCumbre clave={claveInversion(mercado, ticker)} nombre={ticker} />;
}
