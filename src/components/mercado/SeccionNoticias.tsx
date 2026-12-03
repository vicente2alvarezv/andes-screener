import type { FilaVariacion } from "@/lib/datos/filas";
import { obtenerMercadoChile } from "@/lib/datos/mercado-chile";
import { obtenerNoticiasChile } from "@/lib/datos/noticias";
import { Noticias } from "./Noticias";

/**
 * Noticias con su propio streaming: si los medios tardan, el resto de la página no espera. Usa las
 * filas del día (1D) para saber qué empresas mencionadas se mueven fuera de lo común hoy.
 */
export async function SeccionNoticias({
  filasHoy,
  ahora,
}: {
  /** Filas 1D si la página ya las tiene; si no, se calculan (las series vienen de la caché). */
  filasHoy: readonly FilaVariacion[] | null;
  ahora: number;
}) {
  const filas = filasHoy ?? (await obtenerMercadoChile("1D", "CLP", new Date(ahora))).filas;
  const porTicker = new Map(filas.map((f) => [f.ticker, f]));
  const sorpresa = new Map(filas.map((f) => [f.ticker, f.sorpresa]));
  const noticias = await obtenerNoticiasChile(sorpresa, ahora);
  return <Noticias noticias={noticias} filasHoy={porTicker} ahora={ahora} />;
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
