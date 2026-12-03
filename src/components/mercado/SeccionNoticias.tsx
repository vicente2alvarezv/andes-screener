import type { MercadoId } from "@/config/mercados";
import type { MovimientoHoy } from "@/lib/datos/mercado";
import { obtenerNoticias } from "@/lib/datos/noticias";
import { Noticias } from "./Noticias";

/**
 * Noticias con su propio streaming: si los medios tardan, el resto de la página no espera. Usa las
 * filas del día (1D) para saber qué empresas mencionadas se mueven fuera de lo común hoy.
 */
export async function SeccionNoticias({
  mercado,
  filasHoy,
  ahora,
}: {
  mercado: MercadoId;
  filasHoy: readonly MovimientoHoy[];
  ahora: number;
}) {
  const porTicker = new Map(filasHoy.map((f) => [f.ticker, f]));
  const sorpresa = new Map(filasHoy.map((f) => [f.ticker, f.sorpresa]));
  const noticias = await obtenerNoticias(mercado, sorpresa, ahora);
  return <Noticias mercado={mercado} noticias={noticias} filasHoy={porTicker} ahora={ahora} />;
}

export function EsqueletoNoticias() {
  return (
    <div className="flex flex-col gap-3" aria-busy="true" aria-label="Cargando noticias">
      {Array.from({ length: 5 }, (_, i) => (
        <div key={i} className="h-12 animate-pulse rounded-md bg-surface-2" />
      ))}
    </div>
  );
}
