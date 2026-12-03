import { formatearFechaHora } from "@/lib/format";
import { cn } from "@/lib/utils";

const ESTADOS: Record<string, { texto: string; abierto: boolean }> = {
  REGULAR: { texto: "Abierto", abierto: true },
  PRE: { texto: "Pre-apertura", abierto: false },
  PREPRE: { texto: "Pre-apertura", abierto: false },
  POST: { texto: "Cerrado", abierto: false },
  POSTPOST: { texto: "Cerrado", abierto: false },
  CLOSED: { texto: "Cerrado", abierto: false },
};

interface BarraEstadoProps {
  estadoMercado: string | null;
  actualizadoEn: string | null;
  fuente: { nombre: string; oficial: boolean; retrasoMinutos: number };
}

/** Estado del mercado según la fuente, hora del último dato y retraso declarado, sin adornos. */
export function BarraEstado({ estadoMercado, actualizadoEn, fuente }: BarraEstadoProps) {
  const estado = estadoMercado ? ESTADOS[estadoMercado] : undefined;
  return (
    <div
      role="status"
      className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg border border-border bg-surface px-3.5 py-2 text-xs text-text-muted"
    >
      <span className="flex items-center gap-2 font-medium text-text">
        <span
          aria-hidden="true"
          className={cn(
            "size-2 rounded-full",
            estado?.abierto ? "animate-pulse bg-positive" : "bg-neutral",
          )}
        />
        {estado?.texto ?? "Estado desconocido"}
      </span>
      {actualizadoEn && <span>Última cotización: {formatearFechaHora(actualizadoEn)}</span>}
      <span>
        Datos con hasta {fuente.retrasoMinutos} min de retraso · Fuente: {fuente.nombre}
        {fuente.oficial ? "" : " (no oficial)"}
      </span>
    </div>
  );
}
