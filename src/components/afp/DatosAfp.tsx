import { ChevronRight } from "lucide-react";
import { io } from "next/cache";
import Link from "next/link";
import type { ResumenAfp } from "@/lib/calculos/afp";
import { obtenerDatosAfp, type DatosAfp as Datos } from "@/lib/datos/afp";
import { formatearMontoAbreviado } from "@/lib/format";
import { TIPOS_FONDO } from "@/lib/providers/sp-afp";
import { BloqueCumbre } from "@/components/inversiones/Cumbre";
import { Variacion } from "@/components/mercado/Variacion";
import { AvisoAfp } from "./AvisoAfp";
import { ExplicacionFondos } from "./ExplicacionFondos";
import { MapaAfp } from "./MapaAfp";
import { TuAfp } from "./TuAfp";

/** Tonos de los fondos de A (más acciones) a E (más bonos), para la barra de patrimonio. */
export const COLOR_FONDO = {
  A: "var(--mezcla-acciones)",
  B: "color-mix(in oklab, var(--mezcla-acciones) 70%, var(--mezcla-bonos))",
  C: "color-mix(in oklab, var(--mezcla-acciones) 45%, var(--mezcla-bonos))",
  D: "color-mix(in oklab, var(--mezcla-acciones) 20%, var(--mezcla-bonos))",
  E: "var(--mezcla-bonos)",
} as const;

/** Cuánto del patrimonio de la AFP está en cada fondo. */
export function BarraFondos({ afp, alto = "h-2.5" }: { afp: ResumenAfp; alto?: string }) {
  if (!afp.patrimonio) return null;
  return (
    <div aria-hidden="true" className={`flex ${alto} gap-px overflow-hidden rounded-full`}>
      {afp.fondos.map((f) => (
        <span
          key={f.tipo}
          className="block h-full"
          style={{
            width: `${((f.patrimonioComun ?? 0) / afp.patrimonio!) * 100}%`,
            background: COLOR_FONDO[f.tipo],
          }}
        />
      ))}
    </div>
  );
}

function TarjetaAfp({ afp }: { afp: ResumenAfp }) {
  return (
    <li>
      <Link
        href={`/afp/${afp.id}`}
        className="flex h-full flex-col gap-3 rounded-lg border border-border bg-surface p-4 transition-colors duration-150 hover:border-border-strong focus-visible:outline-2"
      >
        <span className="flex items-start justify-between gap-2">
          <span className="flex flex-col">
            <span className="text-lg font-semibold text-text">{afp.nombre}</span>
            <span className="text-sm text-text-muted tabular-nums">
              {afp.patrimonio
                ? `Administra ${formatearMontoAbreviado(afp.patrimonio, "CLP")}`
                : "Patrimonio no disponible"}
            </span>
          </span>
          <ChevronRight aria-hidden="true" className="mt-1 size-4 text-text-subtle" />
        </span>
        <BarraFondos afp={afp} />
        <span className="grid grid-cols-5 gap-1 text-center">
          {afp.fondos.map((f) => (
            <span key={f.tipo} className="flex flex-col gap-0.5">
              <span className="text-xs font-medium text-text-muted">{f.tipo}</span>
              <Variacion
                valor={f.rentabilidad?.doceMeses != null ? f.rentabilidad.doceMeses / 100 : null}
                decimales={1}
                className="text-xs"
              />
            </span>
          ))}
        </span>
      </Link>
    </li>
  );
}

/** Contenido de /afp: explicación, mapa de las 7 AFP y sus tarjetas. Va dentro de <Suspense>. */
export async function DatosAfp() {
  await io();
  let datos: Datos;
  try {
    datos = await obtenerDatosAfp();
  } catch (error) {
    console.error("[afp]", error instanceof Error ? error.message : error);
    return (
      <p className="rounded-lg border border-border bg-surface px-4 py-3 text-sm text-text-muted">
        La Superintendencia de Pensiones no respondió y los datos de las AFP no están disponibles
        por ahora. Vuelve a intentar en unos minutos.
      </p>
    );
  }
  const { rentabilidad } = datos;
  const afps = datos.afps.map((a) => ({
    ...a,
    fondos: a.fondos.map((f) => ({ ...f, serie: [] })),
  }));
  const fechaCuotas = TIPOS_FONDO.map((t) => datos.fechaComun[t]).find(Boolean) ?? null;

  return (
    <div className="flex flex-col gap-6">
      {/* Primero tu AFP: antes había que pasar la explicación y el mapa para elegir una (D52). */}
      <TuAfp afps={afps} rotulo={rentabilidad?.rotulos.doceMeses ?? null} />
      <ExplicacionFondos cartera={datos.cartera} />
      <MapaAfp
        afps={afps}
        sistema={rentabilidad?.sistema ?? null}
        rotulos={
          rentabilidad && {
            mes: rentabilidad.rotulos.mes,
            año: rentabilidad.rotulos.año,
            doceMeses: rentabilidad.rotulos.doceMeses,
          }
        }
        fechaComun={datos.fechaComun}
      />
      <BloqueCumbre variante="afp" />
      <section aria-labelledby="las-afp" className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <h2 id="las-afp" className="text-xl font-semibold text-text">
            Cada AFP y sus fondos
          </h2>
          <p className="text-sm text-text-muted">
            La barra muestra cómo se reparte su patrimonio entre los fondos A a E; las cifras, su
            rentabilidad real en 12 meses
            {rentabilidad && ` (${rentabilidad.rotulos.doceMeses})`}.
          </p>
        </div>
        <ul
          aria-label="AFP"
          className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
        >
          {datos.afps.map((a) => (
            <TarjetaAfp key={a.id} afp={a} />
          ))}
        </ul>
        <p className="text-xs text-text-subtle">
          Patrimonio total de las 7 AFP:{" "}
          {formatearMontoAbreviado(
            datos.afps.reduce((s, a) => s + (a.patrimonio ?? 0), 0),
            "CLP",
          )}
          {datos.afps.some((a) => a.patrimonio === null) && " (sin contar las que no informaron)"}.
          Van en orden alfabético.
        </p>
      </section>
      <AvisoAfp datos={datos} fechaCuotas={fechaCuotas} />
    </div>
  );
}
