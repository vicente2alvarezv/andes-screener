import { obtenerHistoriaFondo, type HistoriaFondo } from "@/lib/datos/rentabilidad-fondos";
import { formatearFecha } from "@/lib/format";
import { RentabilidadFondo } from "./RentabilidadFondo";

/** Rentabilidad real del fondo según la AAFM (D49). Va en su propio <Suspense>. */
export async function DatosRentabilidad({ run }: { run: string }) {
  let historia: HistoriaFondo | null;
  try {
    historia = await obtenerHistoriaFondo(run);
  } catch (error) {
    console.error("[rentabilidad]", error instanceof Error ? error.message : error);
    return (
      <p className="text-sm text-text-muted">
        La fuente de la rentabilidad (AAFM) no respondió. Vuelve a intentar en unos minutos.
      </p>
    );
  }
  if (!historia) {
    return (
      <p className="text-sm text-text-muted">
        El comparador de la AAFM no tiene la rentabilidad de este fondo para una serie que pueda
        comprar cualquier persona (solo series APV, institucionales o con montos mínimos altos).
      </p>
    );
  }
  const { rentabilidad, dias, fecha, fuente } = historia;
  return (
    <RentabilidadFondo
      rentabilidad={rentabilidad.rentabilidad}
      dias={dias}
      fecha={fecha}
      serie={rentabilidad.serie}
      moneda={rentabilidad.moneda}
      pie={
        <>
          Fuente:{" "}
          <a
            href={fuente.url}
            target="_blank"
            rel="noopener noreferrer"
            className="underline underline-offset-2"
          >
            {fuente.nombre}
          </a>
          , con datos al {formatearFecha(fecha)}. Es la rentabilidad de su valor cuota; otras series
          del mismo fondo cobran distinto y rinden distinto. La rentabilidad pasada no asegura la
          futura.
        </>
      }
    />
  );
}
