import { ArrowLeft, ExternalLink } from "lucide-react";
import { io } from "next/cache";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DESCRIPCION_FONDO } from "@/config/afp";
import type { FondoAfp, ResumenAfp } from "@/lib/calculos/afp";
import { obtenerDatosAfp, type DatosAfp } from "@/lib/datos/afp";
import {
  formatearFecha,
  formatearMontoAbreviado,
  formatearNumero,
  formatearPrecio,
} from "@/lib/format";
import { esAfpId, type Rentabilidad } from "@/lib/providers/sp-afp";
import { Sparkline } from "@/components/mercado/Sparkline";
import { Variacion } from "@/components/mercado/Variacion";
import { AvisoAfp } from "./AvisoAfp";
import { BarraFondos, COLOR_FONDO } from "./DatosAfp";
import { MezclaAfp } from "./MezclaAfp";

const comoFraccion = (v: number | null | undefined) => (v == null ? null : v / 100);

function FilaRentabilidad({
  nombre,
  valor,
  sistema,
}: {
  nombre: string;
  valor: number | null;
  sistema: number | null;
}) {
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto_4.5rem] items-baseline gap-3 border-b border-border py-1.5 text-sm last:border-0">
      <span className="truncate text-text-muted">{nombre}</span>
      <Variacion valor={comoFraccion(valor)} className="font-semibold" />
      <span className="text-right text-xs text-text-subtle tabular-nums">
        {sistema === null ? (
          "—"
        ) : (
          <Variacion valor={comoFraccion(sistema)} className="text-text-subtle" />
        )}
      </span>
    </li>
  );
}

function TarjetaFondo({
  fondo,
  afp,
  datos,
}: {
  fondo: FondoAfp;
  afp: ResumenAfp;
  datos: DatosAfp;
}) {
  const { tipo, cuota, rentabilidad, cartera, serie } = fondo;
  const sistema: Rentabilidad | null = datos.rentabilidad?.sistema[tipo] ?? null;
  const rotulos = datos.rentabilidad?.rotulos;
  const parte =
    afp.patrimonio && fondo.patrimonioComun ? (fondo.patrimonioComun / afp.patrimonio) * 100 : null;

  return (
    <section
      id={`fondo-${tipo.toLowerCase()}`}
      aria-labelledby={`titulo-fondo-${tipo}`}
      className="scroll-mt-20 rounded-lg border border-border bg-surface"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-border px-4 py-3">
        <h2 id={`titulo-fondo-${tipo}`} className="flex items-center gap-2.5">
          <span
            aria-hidden="true"
            className="size-3 rounded-sm"
            style={{ background: COLOR_FONDO[tipo] }}
          />
          <span className="text-lg font-semibold text-text">Fondo {tipo}</span>
          <span className="text-sm text-text-muted">{DESCRIPCION_FONDO[tipo].riesgo}</span>
        </h2>
        <span className="text-sm text-text-muted tabular-nums">
          {cuota ? formatearMontoAbreviado(cuota.patrimonio, "CLP") : "—"}
          {parte !== null && ` · ${formatearNumero(parte, 0)}% de la AFP`}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-5 p-4 md:grid-cols-3 md:gap-6">
        <div className="flex flex-col gap-2">
          <h3 className="text-xs font-medium tracking-wide text-text-subtle uppercase">
            Valor cuota
          </h3>
          {cuota ? (
            <>
              <p className="flex items-baseline gap-2">
                <span className="text-xl font-semibold text-text tabular-nums">
                  {formatearPrecio(cuota.valorCuota, "CLP")}
                </span>
                <span className="text-xs text-text-muted">al {formatearFecha(cuota.fecha)}</span>
              </p>
              <Sparkline
                valores={serie.map((p) => p.valorCuota)}
                ancho={280}
                alto={56}
                className="h-14 w-full max-w-[280px]"
              />
              <p className="text-xs text-text-subtle">
                Último año, en pesos y sin descontar la inflación.
              </p>
            </>
          ) : (
            <p className="text-sm text-text-muted">
              La Superintendencia no entregó el valor cuota.
            </p>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <h3 className="flex items-baseline justify-between text-xs font-medium tracking-wide text-text-subtle uppercase">
            Rentabilidad real
            <span className="tracking-normal normal-case">Sistema</span>
          </h3>
          {rentabilidad && rotulos ? (
            <ul>
              <FilaRentabilidad
                nombre={rotulos.mes}
                valor={rentabilidad.mes}
                sistema={sistema?.mes ?? null}
              />
              <FilaRentabilidad
                nombre="En el año"
                valor={rentabilidad.año}
                sistema={sistema?.año ?? null}
              />
              <FilaRentabilidad
                nombre="Últimos 12 meses"
                valor={rentabilidad.doceMeses}
                sistema={sistema?.doceMeses ?? null}
              />
              <FilaRentabilidad
                nombre="Promedio anual desde 2002"
                valor={rentabilidad.promedioDesde2002}
                sistema={sistema?.promedioDesde2002 ?? null}
              />
            </ul>
          ) : (
            <p className="text-sm text-text-muted">La rentabilidad no está disponible por ahora.</p>
          )}
          {rentabilidad && rentabilidad.promedioDesde2002 === null && (
            <p className="text-xs text-text-subtle">
              Sin promedio desde 2002: esta AFP empezó a operar después.
            </p>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <h3 className="text-xs font-medium tracking-wide text-text-subtle uppercase">
            En qué invierte
          </h3>
          {cartera ? (
            <MezclaAfp cartera={cartera} />
          ) : (
            <p className="text-sm text-text-muted">La cartera no está disponible por ahora.</p>
          )}
        </div>
      </div>
    </section>
  );
}

/** Página de una AFP: sus cinco fondos. Va dentro de <Suspense>. */
export async function DatosAfpDetalle({ id }: { id: string }) {
  await io();
  if (!esAfpId(id)) notFound();
  let datos: DatosAfp;
  try {
    datos = await obtenerDatosAfp();
  } catch (error) {
    console.error("[afp]", error instanceof Error ? error.message : error);
    return (
      <p className="rounded-lg border border-border bg-surface px-4 py-3 text-sm text-text-muted">
        La Superintendencia de Pensiones no respondió y los datos de esta AFP no están disponibles
        por ahora. Vuelve a intentar en unos minutos.
      </p>
    );
  }
  const afp = datos.afps.find((a) => a.id === id)!;
  const ultima = afp.fondos
    .map((f) => f.cuota?.fecha)
    .filter((f): f is string => Boolean(f))
    .sort()
    .at(-1);

  return (
    <div className="flex flex-col gap-5">
      <Link
        href="/afp"
        className="flex h-11 w-fit items-center gap-2 rounded-lg border border-border-strong bg-surface px-3.5 text-sm font-medium text-text hover:bg-surface-2"
      >
        <ArrowLeft aria-hidden="true" className="size-4" />
        Todas las AFP
      </Link>

      <header className="flex flex-col gap-3">
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
          <div className="flex flex-col gap-1">
            <p className="text-sm text-text-muted">Administradora de fondos de pensiones</p>
            <h1 className="text-2xl leading-tight font-semibold text-text md:text-3xl">
              AFP {afp.nombre}
            </h1>
          </div>
          {afp.patrimonio && (
            <div className="flex flex-col md:items-end">
              <span className="text-2xl font-semibold text-text tabular-nums">
                {formatearMontoAbreviado(afp.patrimonio, "CLP")}
              </span>
              <span className="text-sm text-text-muted">administra en sus cinco fondos</span>
            </div>
          )}
        </div>
        <BarraFondos afp={afp} alto="h-3" />
        <nav aria-label="Fondos de la AFP" className="flex flex-wrap gap-2">
          {afp.fondos.map((f) => (
            <a
              key={f.tipo}
              href={`#fondo-${f.tipo.toLowerCase()}`}
              className="flex h-11 items-center gap-2 rounded-full border border-border-strong bg-surface px-4 text-sm font-medium text-text hover:bg-surface-2"
            >
              <span
                aria-hidden="true"
                className="size-2.5 rounded-sm"
                style={{ background: COLOR_FONDO[f.tipo] }}
              />
              Fondo {f.tipo}
            </a>
          ))}
        </nav>
      </header>

      <div className="flex flex-col gap-4">
        {afp.fondos.map((f) => (
          <TarjetaFondo key={f.tipo} fondo={f} afp={afp} datos={datos} />
        ))}
      </div>

      <p className="text-sm text-text-muted">
        La columna «Sistema» es el promedio de las 7 AFP que publica la Superintendencia. Las
        comisiones de cada AFP están en la{" "}
        <a
          href={datos.fuente.comisiones}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-text underline underline-offset-2"
        >
          tabla oficial de comisiones
          <ExternalLink aria-hidden="true" className="size-3.5" />
        </a>
        .
      </p>
      <AvisoAfp datos={datos} fechaCuotas={ultima ?? null} />
    </div>
  );
}
