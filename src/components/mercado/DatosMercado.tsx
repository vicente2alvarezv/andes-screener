import Link from "next/link";
import { Download } from "lucide-react";
import { Suspense } from "react";
import { DEFINICIONES, segundosRefresco } from "@/config/definiciones";
import { esModoColor, type ModoColor } from "@/config/heatmap";
import { MERCADOS, type MercadoId } from "@/config/mercados";
import { NOMBRE_PERIODO, PERIODOS } from "@/config/periodos";
import { SITE } from "@/config/site";
import { paraFicha } from "@/lib/datos/filas";
import { obtenerMercado } from "@/lib/datos/mercado";
import { filtrarPorSector, leerSector } from "@/lib/filtros";
import { formatearMomento } from "@/lib/format";
import { leerOrden } from "@/lib/orden";
import { fechaEnZona } from "@/lib/providers/reparacion";
import { hrefConParam, leerPeriodo } from "@/lib/url-state";
import { cn } from "@/lib/utils";
import { Relieve } from "@/components/relieve/Relieve";
import { ControlSegmentado } from "@/components/ui/control-segmentado";
import { BarraEstado } from "./BarraEstado";
import { FichaAccion } from "./FichaAccion";
import { MapaCalor } from "./MapaCalor";
import { Panel } from "./Panel";
import { PanelDolar } from "./PanelDolar";
import { ListaEtfs } from "./ListaEtfs";
import { PreciosEnVivo } from "./PreciosEnVivo";
import { BloqueCumbre } from "@/components/inversiones/Cumbre";
import { Rankings } from "./Rankings";
import { RefrescoAutomatico } from "./RefrescoAutomatico";
import { EsqueletoNoticias, SeccionNoticias } from "./SeccionNoticias";
import { TablaScreener } from "./TablaScreener";
import { TiraIndicadores } from "./TiraIndicadores";

type ParamsPagina = Promise<Record<string, string | string[] | undefined>>;

function aURLSearchParams(crudo: Awaited<ParamsPagina>): URLSearchParams {
  const params = new URLSearchParams();
  for (const [clave, valor] of Object.entries(crudo)) {
    if (typeof valor === "string") params.set(clave, valor);
  }
  return params;
}

/** Contenido de un mercado con datos reales. Lee la URL, así que va dentro de <Suspense>. */
export async function DatosMercado({
  mercado,
  searchParams,
}: {
  mercado: MercadoId;
  searchParams: ParamsPagina;
}) {
  const { moneda, sectores, universoTexto, bolsaTexto } = DEFINICIONES[mercado];
  const params = aURLSearchParams(await searchParams);
  const ruta = MERCADOS[mercado].ruta;
  const periodo = leerPeriodo(params);
  const colorParam = params.get("color");
  const modo: ModoColor = esModoColor(colorParam) ? colorParam : "pct";
  const orden = leerOrden(params.get("orden"));
  const sector = leerSector(params.get("sector"), sectores);

  // Los ETF (D57) van en su propia sección: el mapa, los rankings y la tabla son de acciones.
  const todo = await obtenerMercado(mercado, periodo, moneda);
  const datos = { ...todo, filas: todo.filas.filter((f) => f.tipo !== "etf") };
  const etfs = todo.filas.filter((f) => f.tipo === "etf");
  // Instante de esta respuesta (la página ya es dinámica): para decir "hoy" o "ayer".
  const ahora = datos.generadoEn;
  const filasTabla = filtrarPorSector(datos.filas, sector);
  const refresco = segundosRefresco(mercado, datos.estadoMercado);
  // Tras un rato sin visitas se muestra el último resultado guardado mientras llega el nuevo.
  const actualizando =
    datos.consultadoEn !== null && ahora - Date.parse(datos.consultadoEn) > refresco * 2 * 1000;

  const sinTamano = datos.plato.piezas.filter((p) => p.peso === null).map((p) => p.nombre);

  const selectorColor = (
    <ControlSegmentado
      etiqueta="Color del mapa"
      activo={modo}
      conservarScroll
      classNameOpcion="h-8 text-xs sm:h-7"
      opciones={[
        {
          id: "pct",
          href: hrefConParam(ruta, params, "color", "pct", "pct"),
          contenido: "Variación %",
        },
        {
          id: "sigma",
          href: hrefConParam(ruta, params, "color", "sigma", "pct"),
          contenido: "Sorpresa σ",
          titulo: "Qué tan inusual es el movimiento para cada acción",
        },
      ]}
    />
  );

  const csv = new URLSearchParams({ mercado, periodo, formato: "csv" });
  if (sector) csv.set("sector", sector);
  if (params.get("orden")) csv.set("orden", params.get("orden")!);

  const descargar = (
    <a
      href={`/api/cotizaciones?${csv.toString()}`}
      download
      className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border px-2.5 text-xs font-medium text-text-muted hover:bg-surface-2 hover:text-text sm:h-7"
    >
      <Download aria-hidden="true" className="size-3.5" />
      Descargar CSV
    </a>
  );

  const sectoresPresentes = sectores.filter((s) => datos.filas.some((f) => f.sector === s));
  const chip = (etiqueta: string, valor: string | null, activo: boolean) => (
    <Link
      key={etiqueta}
      href={hrefConParam(ruta, params, "sector", valor)}
      scroll={false}
      aria-current={activo ? "true" : undefined}
      className={cn(
        "inline-flex h-8 items-center rounded-full border px-3 text-xs whitespace-nowrap sm:h-7",
        activo
          ? "border-primary bg-primary/15 font-medium text-text"
          : "border-border text-text-muted hover:bg-surface-2 hover:text-text",
      )}
    >
      {etiqueta}
    </Link>
  );

  return (
    // Precios de la tabla y la ficha cada 5 o 15 s; el resto, cada `refresco` segundos (D56).
    <PreciosEnVivo mercado={mercado}>
      <div className="flex flex-col gap-4">
        <RefrescoAutomatico cadaSegundos={refresco} pronto={actualizando} />
        <FichaAccion
          mercado={mercado}
          moneda={moneda}
          periodo={NOMBRE_PERIODO[periodo]}
          filas={todo.filas.map(paraFicha)}
        />
        <Relieve
          seccion={mercado}
          datos={datos.plato}
          hoy={fechaEnZona(ahora / 1000, SITE.zonaHoraria)}
          abierta={datos.estadoMercado === "REGULAR"}
          actualizado={datos.consultadoEn && formatearMomento(datos.consultadoEn, ahora)}
          respaldo={
            <MapaCalor
              mercado={mercado}
              moneda={moneda}
              filas={datos.filas}
              periodo={periodo}
              modo={modo}
            />
          }
        />
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-xs text-text-muted">
          <p className="max-w-2xl">
            Mientras más grande el bloque, más vale la empresa. El color y la altura dicen cuánto
            cambió su precio: verde sube, rojo baja.
            {datos.plato.aproximadas[PERIODOS.indexOf(periodo)] &&
              " Algunos cambios son aproximados (≈ en la tabla)."}
            {sinTamano.length > 0 && ` Sin tamaño informado: ${sinTamano.join(", ")}.`}
            {etfs.length > 0 && (
              <>
                {" "}
                <a href="#etfs" className="font-medium text-primary hover:underline">
                  Ver los {etfs.length} ETF
                </a>
                , que van en su propia sección.
              </>
            )}
          </p>
          {selectorColor}
        </div>
        <BarraEstado
          bolsa={bolsaTexto}
          estadoMercado={datos.estadoMercado}
          actualizadoEn={datos.actualizadoEn}
          consultadoEn={datos.consultadoEn}
          fuente={datos.fuente}
          actualizando={actualizando}
          ahora={ahora}
        />
        <div className="min-w-0">
          <TiraIndicadores indicadores={datos.indicadores} ahora={ahora} />
        </div>

        <Panel titulo="Rankings" className="max-lg:order-4">
          <Rankings filas={datos.filas} moneda={moneda} esUnDia={periodo === "1D"} />
        </Panel>

        {mercado === "chile" && (
          <Panel titulo="Dólar en pesos chilenos" className="max-lg:order-3">
            <Suspense fallback={<div className="h-72 animate-pulse rounded-md bg-surface-2" />}>
              <PanelDolar
                dolar={datos.indicadores.find((i) => i.codigo === "usdclp") ?? null}
                ahora={ahora}
              />
            </Suspense>
          </Panel>
        )}

        <BloqueCumbre className="max-lg:order-4" />

        <Panel titulo="Noticias" className="max-lg:order-5">
          <Suspense fallback={<EsqueletoNoticias />}>
            <SeccionNoticias mercado={mercado} filasHoy={datos.hoy} ahora={ahora} />
          </Suspense>
        </Panel>

        <Panel
          className="max-lg:order-6"
          titulo={
            sector
              ? `Screener · ${sector} · ${filasTabla.length} de ${datos.filas.length} acciones`
              : `Screener · ${datos.filas.length} ${universoTexto}`
          }
          acciones={descargar}
        >
          <nav aria-label="Filtrar por sector" className="-mx-1 mb-3 overflow-x-auto px-1 pb-1">
            <div className="flex gap-1.5 sm:flex-wrap">
              {chip("Todos", null, sector === null)}
              {sectoresPresentes.map((s) => chip(s, s, sector === s))}
            </div>
          </nav>
          <TablaScreener
            filas={filasTabla}
            moneda={moneda}
            orden={orden}
            hrefOrden={(valor) => hrefConParam(ruta, params, "orden", valor, "capitalizacion_desc")}
          />
        </Panel>

        {etfs.length > 0 && (
          <div id="etfs" className="scroll-mt-24 max-lg:order-7">
            <Panel titulo={`ETFs populares · ${etfs.length}`}>
              <ListaEtfs filas={etfs} moneda={moneda} />
            </Panel>
          </div>
        )}
      </div>
    </PreciosEnVivo>
  );
}
