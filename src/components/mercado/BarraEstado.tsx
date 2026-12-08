import { formatearMomento } from "@/lib/format";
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
  bolsa: string;
  estadoMercado: string | null;
  /** Hora de la cotización más reciente de la bolsa. */
  actualizadoEn: string | null;
  /** Hora en que se consultó a la fuente el dato más antiguo de la página. */
  consultadoEn: string | null;
  fuente: { nombre: string; oficial: boolean; retrasoMinutos: number };
  /** Los datos son de un rato atrás y los nuevos vienen en camino: el estado podría haber cambiado. */
  actualizando: boolean;
  /** Instante del render, para decir "hoy" o "ayer". */
  ahora: number;
}

/** Estado del mercado, a qué hora se actualizaron los datos y su retraso, sin adornos. */
export function BarraEstado({
  bolsa,
  estadoMercado,
  actualizadoEn,
  consultadoEn,
  fuente,
  actualizando,
  ahora,
}: BarraEstadoProps) {
  const estado = estadoMercado && !actualizando ? ESTADOS[estadoMercado] : undefined;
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
        {bolsa}: {actualizando ? "actualizando…" : (estado?.texto ?? "estado desconocido")}
      </span>
      {consultadoEn && (
        <span className="font-medium text-text tabular-nums" data-testid="actualizado">
          Actualizado {formatearMomento(consultadoEn, ahora)}
        </span>
      )}
      {actualizadoEn && (
        <span className="tabular-nums">
          Última transacción: {formatearMomento(actualizadoEn, ahora)}
        </span>
      )}
      <span>
        {fuente.retrasoMinutos > 0
          ? `Retraso de hasta ${fuente.retrasoMinutos} min`
          : "Precios en tiempo real"}{" "}
        · Fuente: {fuente.nombre}
        {fuente.oficial ? "" : " (no oficial)"}
      </span>
    </div>
  );
}
