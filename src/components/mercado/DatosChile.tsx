import Link from "next/link";
import { Download } from "lucide-react";
import { Suspense } from "react";
import { FUENTE_YAHOO } from "@/config/fuentes";
import { esModoColor, type ModoColor } from "@/config/heatmap";
import { MERCADOS } from "@/config/mercados";
import { SECTORES_CHILE } from "@/config/universo-chile";
import { obtenerMercadoChile } from "@/lib/datos/mercado-chile";
import { filtrarPorSector, leerSector } from "@/lib/filtros";
import { leerOrden } from "@/lib/orden";
import { hrefConParam, leerPeriodo } from "@/lib/url-state";
import { cn } from "@/lib/utils";
import { ControlSegmentado } from "@/components/ui/control-segmentado";
import { BarraEstado } from "./BarraEstado";
import { MapaCalor } from "./MapaCalor";
import { Panel } from "./Panel";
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

/** Contenido de /chile con datos reales. Lee la URL, así que va dentro de <Suspense>. */
export async function DatosChile({ searchParams }: { searchParams: ParamsPagina }) {
  const params = aURLSearchParams(await searchParams);
  const ruta = MERCADOS.chile.ruta;
  const periodo = leerPeriodo(params);
  const colorParam = params.get("color");
  const modo: ModoColor = esModoColor(colorParam) ? colorParam : "pct";
  const orden = leerOrden(params.get("orden"));
  const sector = leerSector(params.get("sector"));

  const datos = await obtenerMercadoChile(periodo, "CLP");
  // Instante de esta respuesta (la página ya es dinámica): para decir "hoy" o "ayer".
  const ahora = datos.generadoEn;
  const filasTabla = filtrarPorSector(datos.filas, sector);
  const bolsaAbierta = datos.estadoMercado === "REGULAR";
  const refresco = bolsaAbierta ? FUENTE_YAHOO.revalidarCada : FUENTE_YAHOO.refrescoConBolsaCerrada;
  // Tras un rato sin visitas se muestra el último resultado guardado mientras llega el nuevo.
  const actualizando =
    datos.consultadoEn !== null && ahora - Date.parse(datos.consultadoEn) > refresco * 2 * 1000;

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

  const csv = new URLSearchParams({ mercado: "chile", periodo, formato: "csv" });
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

  const sectoresPresentes = SECTORES_CHILE.filter((s) => datos.filas.some((f) => f.sector === s));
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
    <div className="flex flex-col gap-4">
      <RefrescoAutomatico cadaSegundos={refresco} pronto={actualizando} />
      <BarraEstado
        estadoMercado={datos.estadoMercado}
        actualizadoEn={datos.actualizadoEn}
        consultadoEn={datos.consultadoEn}
        fuente={datos.fuente}
        actualizando={actualizando}
        ahora={ahora}
      />
      <TiraIndicadores indicadores={datos.indicadores} ahora={ahora} />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Panel titulo="Mapa de calor" acciones={selectorColor} className="lg:col-span-8">
          <MapaCalor filas={datos.filas} periodo={periodo} modo={modo} />
        </Panel>
        <Panel titulo="Rankings" className="lg:col-span-4">
          <Rankings filas={datos.filas} esUnDia={periodo === "1D"} />
        </Panel>
      </div>

      <Panel titulo="Noticias">
        <Suspense fallback={<EsqueletoNoticias />}>
          <SeccionNoticias filasHoy={datos.hoy} ahora={ahora} />
        </Suspense>
      </Panel>

      <Panel
        titulo={
          sector
            ? `Screener · ${sector} · ${filasTabla.length} de ${datos.filas.length} acciones`
            : `Screener · ${datos.filas.length} acciones del MSCI IPSA`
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
          orden={orden}
          hrefOrden={(valor) => hrefConParam(ruta, params, "orden", valor, "capitalizacion_desc")}
        />
      </Panel>
    </div>
  );
}
