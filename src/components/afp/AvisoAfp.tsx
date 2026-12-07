import { Info } from "lucide-react";
import type { DatosAfp } from "@/lib/datos/afp";
import { textoMesLargo } from "@/lib/afp-vista";
import { formatearFecha } from "@/lib/format";

/** De cuándo son los datos, de dónde salen y qué no son. */
export function AvisoAfp({ datos, fechaCuotas }: { datos: DatosAfp; fechaCuotas: string | null }) {
  const partes = [
    fechaCuotas && `valor cuota y patrimonio al ${formatearFecha(fechaCuotas)}`,
    datos.rentabilidad && `rentabilidad real a ${textoMesLargo(datos.rentabilidad.periodo)}`,
    datos.cartera && `cartera al ${formatearFecha(datos.cartera.fecha)}`,
  ].filter(Boolean);
  return (
    <aside className="flex gap-3 rounded-lg border border-border bg-surface px-4 py-3 text-sm text-text-muted">
      <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-text-subtle" />
      <p>
        Datos de la{" "}
        <a
          href={datos.fuente.url}
          target="_blank"
          rel="noopener noreferrer"
          className="text-text underline underline-offset-2"
        >
          Superintendencia de Pensiones
        </a>
        {partes.length > 0 && `: ${partes.join(", ")}`}. La rentabilidad pasada no asegura la
        futura, y esto no es una recomendación para elegir AFP ni fondo.
      </p>
    </aside>
  );
}
