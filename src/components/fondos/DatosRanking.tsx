import { obtenerRentabilidadesFondos } from "@/lib/datos/rentabilidad-fondos";
import { RankingFondos, type FilaRanking } from "./RankingFondos";

const MESES = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
];

/** "2026-12-06" → "del 1 al 6 de diciembre". */
function rotuloMes(fecha: string): string {
  const [, mes, dia] = fecha.split("-").map(Number);
  const nombre = MESES[(mes ?? 1) - 1];
  return dia === 1 ? `el 1 de ${nombre}` : `del 1 al ${dia} de ${nombre}`;
}

export type FondoParaRanking = Omit<FilaRanking, "serie" | "moneda" | "rentabilidad">;

/**
 * Ranking de rentabilidad. Va en su propio <Suspense>: la primera carga del día pide el reporte a
 * la AAFM y la galería no debe esperarlo. Solo entran fondos con cartera en Andes, para que cada
 * fila abra su ficha. Si la AAFM falla, no se muestra.
 */
export async function DatosRanking({ fondos }: { fondos: readonly FondoParaRanking[] }) {
  let rentabilidades;
  try {
    rentabilidades = await obtenerRentabilidadesFondos();
  } catch (error) {
    console.error("[ranking]", error instanceof Error ? error.message : error);
    return null;
  }
  const porRun = new Map(rentabilidades.fondos.map((r) => [r.run, r]));
  const filas: FilaRanking[] = fondos.flatMap((f) => {
    const r = porRun.get(f.run);
    return r ? [{ ...f, serie: r.serie, moneda: r.moneda, rentabilidad: r.rentabilidad }] : [];
  });
  if (filas.length === 0) return null;
  const { fuente } = rentabilidades;
  return (
    <RankingFondos
      filas={filas}
      rotuloMes={rotuloMes(rentabilidades.fecha)}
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
          . Para cada fondo se usa su serie de entrada (sin APV, institucionales ni montos mínimos
          altos), en su moneda. La rentabilidad pasada no asegura la futura y este orden no es una
          recomendación de inversión.
        </>
      }
    />
  );
}
