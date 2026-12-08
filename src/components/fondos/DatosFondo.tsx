import { ArrowLeft, ArrowUpRight, Plus } from "lucide-react";
import { CUMBRE_ACEPTA_FONDOS, enlaceAgregar } from "@/config/mercados";
import { io } from "next/cache";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PERIODOS_FONDO, RUN_REFERENCIA_IPSA } from "@/config/fondos";
import {
  CATEGORIAS_FONDO,
  categoriaFondo,
  compararConIndice,
  movimientoPonderado,
  type PesoAccion,
} from "@/lib/calculos/fondos";
import { paraFicha } from "@/lib/datos/filas";
import { obtenerDetalleFondo, type DetalleFondo } from "@/lib/datos/fondos";
import { obtenerMercado } from "@/lib/datos/mercado";
import {
  administradoraCorta,
  celdasContraIndice,
  celdasPeriodo,
  formatearPuntos,
  nombreFondoVisible,
  type CotizacionHoy,
} from "@/lib/fondos-vista";
import { formatearNumero } from "@/lib/format";
import { FichaAccion } from "@/components/mercado/FichaAccion";
import { Panel } from "@/components/mercado/Panel";
import { RefrescoAutomatico } from "@/components/mercado/RefrescoAutomatico";
import { AvisoCartera } from "./AvisoCartera";
import { cotizacionesDe, variacionesDe } from "./datos-comunes";
import { MapaPesos } from "./MapaPesos";
import { MapaPeriodos, type PropsMapaPeriodos } from "./MapaPeriodos";
import { DatosInversiones } from "./DatosInversiones";
import { DatosRentabilidad } from "./DatosRentabilidad";
import { DeudaDelFondo, MezclaPorTipo, PorPais, PrincipalesInversiones } from "./MezclaFondo";

/** Acciones chilenas del fondo (las que van al mapa), de mayor a menor. */
const accionesChilenas = (d: DetalleFondo): PesoAccion[] =>
  d.inversiones
    .filter((i) => i.tipo === "ACC" && i.porcentaje > 0)
    .map((i) => ({ ticker: i.nemotecnico, porcentaje: i.porcentaje }));

function Leyenda({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-2xs text-text-subtle">
      {children}
    </div>
  );
}

const Muestra = ({ color, texto }: { color: string; texto: string }) => (
  <span className="flex items-center gap-1.5">
    <span aria-hidden="true" className="size-2.5 rounded-sm" style={{ background: color }} />
    {texto}
  </span>
);

function ContraIndice({
  acciones,
  indice,
  cotizaciones,
}: {
  acciones: PesoAccion[];
  indice: PesoAccion[];
  cotizaciones: ReadonlyMap<string, CotizacionHoy>;
}) {
  const { coincidencia, diferencias } = compararConIndice(acciones, indice);
  const pesos = (lado: "fondo" | "indice") => new Map(diferencias.map((d) => [d.ticker, d[lado]]));
  const celdas = celdasContraIndice(acciones, pesos("fondo"), pesos("indice"), cotizaciones);
  const mayores = diferencias.slice(0, 8);
  const tope = Math.max(...mayores.flatMap((d) => [d.fondo, d.indice]), 0.01);
  const nombre = (t: string) => cotizaciones.get(t)?.nombreCorto ?? t;

  return (
    <section aria-labelledby="contra-ipsa" className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 id="contra-ipsa" className="text-xl font-semibold text-text">
          Contra el IPSA
        </h2>
        <p className="max-w-3xl text-md text-text-muted">
          Sus acciones chilenas tienen un{" "}
          <strong className="font-semibold text-text tabular-nums">
            {formatearNumero(coincidencia * 100, 0)}%
          </strong>{" "}
          de su reparto en común con el IPSA. El resto es lo que el fondo pone distinto: más peso en
          unas empresas, menos en otras.
        </p>
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Panel titulo="Cuánto más o menos pesa cada acción">
          <div className="flex flex-col gap-3">
            <MapaPesos celdas={celdas} etiqueta="Diferencia de peso frente al IPSA por acción" />
            <Leyenda>
              <Muestra color="var(--fondo-sobre)" texto="Pesa más que en el IPSA" />
              <Muestra color="var(--fondo-bajo)" texto="Pesa menos" />
              <Muestra color="var(--heat-neutral)" texto="Parecido" />
              <span>pp = puntos porcentuales</span>
            </Leyenda>
          </div>
        </Panel>
        <Panel titulo="Donde más se aleja">
          <ol className="flex flex-col gap-2.5">
            {mayores.map((d) => {
              const mas = d.fondo >= d.indice;
              const color = mas ? "var(--fondo-sobre)" : "var(--fondo-bajo)";
              const izquierda = (Math.min(d.fondo, d.indice) / tope) * 100;
              return (
                <li
                  key={d.ticker}
                  className="grid grid-cols-[minmax(5.5rem,auto)_minmax(0,1fr)_auto] items-center gap-3 text-sm"
                >
                  <span className="truncate text-text">{nombre(d.ticker)}</span>
                  <span aria-hidden="true" className="relative h-4">
                    <span className="absolute inset-x-0 top-[7px] h-0.5 rounded bg-surface-3" />
                    <span
                      className="absolute top-[7px] h-0.5"
                      style={{
                        left: `${izquierda}%`,
                        width: `${(Math.abs(d.fondo - d.indice) / tope) * 100}%`,
                        background: color,
                      }}
                    />
                    <span
                      className="absolute top-[3px] -ml-[5px] size-2.5 rounded-full bg-text-subtle"
                      style={{ left: `${(d.indice / tope) * 100}%` }}
                    />
                    <span
                      className="absolute top-[3px] -ml-[5px] size-2.5 rounded-full"
                      style={{ left: `${(d.fondo / tope) * 100}%`, background: color }}
                    />
                  </span>
                  <span className="text-xs text-text-muted tabular-nums">
                    {formatearPuntos(d.fondo - d.indice)}
                  </span>
                </li>
              );
            })}
          </ol>
          <p className="mt-3 text-xs text-text-subtle">
            Punto gris: peso en el ETF del IPSA. Punto de color: peso en este fondo. Ambos se miden
            sobre sus acciones chilenas, sin contar bonos ni caja.
          </p>
        </Panel>
      </div>
    </section>
  );
}

/** Página de un fondo: ficha y comparación con el IPSA. Va dentro de <Suspense>. */
export async function DatosFondo({ run }: { run: string }) {
  await io();
  if (!/^\d{3,6}$/.test(run)) notFound();
  let fondo: DetalleFondo | null;
  let referencia: DetalleFondo | null;
  try {
    [fondo, referencia] = await Promise.all([
      obtenerDetalleFondo(run),
      run === RUN_REFERENCIA_IPSA ? null : obtenerDetalleFondo(RUN_REFERENCIA_IPSA),
    ]);
  } catch (error) {
    console.error("[fondos]", error instanceof Error ? error.message : error);
    return (
      <p className="rounded-lg border border-border bg-surface px-4 py-3 text-sm text-text-muted">
        La CMF no respondió y la cartera de este fondo no está disponible por ahora. Vuelve a
        intentar en unos minutos.
      </p>
    );
  }
  if (!fondo) notFound();

  const mercado = await obtenerMercado("chile", "1D", "CLP").catch(() => null);
  const cotizaciones = mercado ? cotizacionesDe(mercado) : new Map<string, CotizacionHoy>();
  const acciones = accionesChilenas(fondo);
  const categoria = CATEGORIAS_FONDO.find((c) => c.id === categoriaFondo(fondo))!;
  const administradora = administradoraCorta(fondo.administradora);
  // La rentabilidad real va arriba en los fondos sin mapa, y bajo el mapa en los de acciones.
  const rentabilidad = (
    <Panel titulo="Cuánto ha rentado">
      <Suspense fallback={<div className="h-72 animate-pulse rounded-md bg-surface-2" />}>
        <DatosRentabilidad run={fondo.run} />
      </Suspense>
    </Panel>
  );

  return (
    <div className="flex flex-col gap-5">
      <RefrescoAutomatico cadaSegundos={120} pronto={false} />
      {mercado && (
        <FichaAccion
          mercado="chile"
          moneda="CLP"
          periodo="hoy"
          filas={mercado.filas.map(paraFicha)}
        />
      )}
      <Link
        href="/fondos"
        className="flex h-11 w-fit items-center gap-2 rounded-lg border border-border-strong bg-surface px-3.5 text-sm font-medium text-text hover:bg-surface-2"
      >
        <ArrowLeft aria-hidden="true" className="size-4" />
        Todos los fondos
      </Link>

      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="flex min-w-0 flex-col gap-1">
          <p className="text-sm text-text-muted">
            {[administradora, `RUN ${fondo.run}`, categoria.nombre].filter(Boolean).join(" · ")}
          </p>
          <h1 className="text-2xl leading-tight font-semibold text-balance text-text md:text-3xl">
            {nombreFondoVisible(fondo.nombreLargo ?? fondo.nombre)}
          </h1>
        </div>
        {CUMBRE_ACEPTA_FONDOS && (
          <a
            href={enlaceAgregar(`fondo:${fondo.run}`)}
            className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-md bg-primary px-3.5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
          >
            <Plus aria-hidden="true" className="size-4" strokeWidth={2.5} />
            Agregar a mi portafolio en Cumbre
            <ArrowUpRight aria-hidden="true" className="size-3.5" />
          </a>
        )}
      </header>

      <AvisoCartera periodo={fondo.periodo} url={fondo.fuente.url} />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        {acciones.length > 0 ? (
          <Panel titulo="Cómo les ha ido a sus acciones chilenas">
            <Suspense fallback={null}>
              <MapaPeriodos
                celdas={
                  Object.fromEntries(
                    PERIODOS_FONDO.map((p) => [p.id, celdasPeriodo(acciones, cotizaciones, p.id)]),
                  ) as PropsMapaPeriodos["celdas"]
                }
                movimiento={
                  Object.fromEntries(
                    PERIODOS_FONDO.map((p) => [
                      p.id,
                      movimientoPonderado(acciones, variacionesDe(cotizaciones, p.id)),
                    ]),
                  ) as PropsMapaPeriodos["movimiento"]
                }
              />
            </Suspense>
          </Panel>
        ) : (
          rentabilidad
        )}
        <div className="flex flex-col gap-4">
          <Panel titulo="En qué invierte">
            <MezclaPorTipo totalPorTipo={fondo.totalPorTipo} />
          </Panel>
          <Panel titulo="Dónde está el emisor">
            <PorPais paises={fondo.porPais} />
          </Panel>
        </div>
      </div>

      {acciones.length > 0 && rentabilidad}

      {fondo.deuda && (
        <Panel titulo="Cómo es su deuda">
          <DeudaDelFondo perfil={fondo.deuda} />
        </Panel>
      )}

      <Panel titulo="Sus 10 inversiones más grandes">
        {/* Mientras llegan las rentabilidades, la lista simple. */}
        <Suspense fallback={<PrincipalesInversiones inversiones={fondo.inversiones} />}>
          <DatosInversiones inversiones={fondo.inversiones} />
        </Suspense>
      </Panel>

      {acciones.length > 0 && referencia && (
        <ContraIndice
          acciones={acciones}
          indice={accionesChilenas(referencia)}
          cotizaciones={cotizaciones}
        />
      )}
      {run === RUN_REFERENCIA_IPSA && (
        <p className="text-sm text-text-muted">
          Este fondo replica el MSCI IPSA: es la referencia con la que Andes compara a los demás.
        </p>
      )}
    </div>
  );
}
