import { io } from "next/cache";
import { categoriaFondo } from "@/lib/calculos/fondos";
import { obtenerGaleriaFondos } from "@/lib/datos/fondos";
import { obtenerRentabilidadesFondos } from "@/lib/datos/rentabilidad-fondos";
import { administradoraCorta, nombreFondoVisible } from "@/lib/fondos-vista";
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
function rotuloMes(fecha: string | null): string | null {
  if (!fecha) return null;
  const [, mes, dia] = fecha.split("-").map(Number);
  const nombre = MESES[(mes ?? 1) - 1];
  return dia === 1 ? `el 1 de ${nombre}` : `del 1 al ${dia} de ${nombre}`;
}

/** Ranking de rentabilidad. Va en su propio <Suspense>: si la AAFM tarda o falla, la galería no espera. */
export async function DatosRanking() {
  await io();
  let rentabilidades;
  let galeria;
  try {
    [rentabilidades, galeria] = await Promise.all([
      obtenerRentabilidadesFondos(),
      obtenerGaleriaFondos(),
    ]);
  } catch (error) {
    console.error("[ranking]", error instanceof Error ? error.message : error);
    return null;
  }
  const porRun = new Map(galeria.fondos.map((f) => [f.run, f]));
  // Solo fondos con cartera en Andes: así cada fila abre su ficha.
  const filas: FilaRanking[] = rentabilidades.fondos.flatMap((r) => {
    const f = porRun.get(r.run);
    if (!f) return [];
    return [
      {
        run: r.run,
        nombre: nombreFondoVisible(f.nombreLargo ?? f.nombre),
        administradora: administradoraCorta(f.administradora),
        categoria: categoriaFondo(f),
        serie: r.serie,
        moneda: r.moneda,
        rentabilidad: r.rentabilidad,
      },
    ];
  });
  if (filas.length === 0) return null;

  return (
    <RankingFondos
      filas={filas}
      rotuloMes={rotuloMes(rentabilidades.fecha)}
      pie={
        <>
          Fuente:{" "}
          <a
            href={rentabilidades.fuente.url}
            target="_blank"
            rel="noopener noreferrer"
            className="underline underline-offset-2"
          >
            {rentabilidades.fuente.nombre}
          </a>
          . Para cada fondo se usa su serie de entrada (sin APV ni montos mínimos altos), en su
          moneda. La rentabilidad pasada no asegura la futura y este orden no es una recomendación
          de inversión.
        </>
      }
    />
  );
}
