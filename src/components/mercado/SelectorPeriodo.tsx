"use client";

import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { useParamsAdelantados } from "@/components/relieve/useParamsAdelantados";
import { ControlSegmentado, type OpcionSegmento } from "@/components/ui/control-segmentado";
import { NOMBRE_PERIODO, PERIODOS, type Periodo } from "@/config/periodos";
import { hrefPeriodo, leerPeriodo, type ParamsLectura } from "@/lib/url-state";

function opcionesPeriodo(pathname: string, params: ParamsLectura | null): OpcionSegmento[] {
  return PERIODOS.map((periodo) => ({
    id: periodo,
    href: hrefPeriodo(pathname, params, periodo),
    titulo: NOMBRE_PERIODO[periodo],
    // El texto visible ("1M") forma parte del nombre accesible, y el lector de pantalla
    // escucha además el nombre completo ("1M, 1 mes").
    contenido: (
      <>
        {periodo}
        <span className="sr-only">, {NOMBRE_PERIODO[periodo]}</span>
      </>
    ),
  }));
}

function Selector({ activo, params }: { activo: Periodo | null; params: ParamsLectura | null }) {
  const pathname = usePathname();
  return (
    <ControlSegmentado
      etiqueta="Periodo"
      opciones={opcionesPeriodo(pathname, params)}
      activo={activo}
      conservarScroll
      className="w-full sm:w-auto"
      classNameOpcion="h-10 px-2 text-xs tabular-nums sm:h-7 sm:min-w-11 sm:px-3"
    />
  );
}

function SelectorConParametros() {
  // Marca el periodo tocado al mismo tiempo que cambia el plato, sin esperar al servidor.
  const { params } = useParamsAdelantados();
  return <Selector activo={leerPeriodo(params)} params={params} />;
}

/**
 * Periodo global de la página (1D…1A). Vive en `?periodo=` para que la vista
 * se pueda compartir y recargar sin perderse.
 */
export function SelectorPeriodo() {
  return (
    // Antes de leer la URL no se marca ninguna opción, para no mostrar un periodo equivocado.
    <Suspense fallback={<Selector activo={null} params={null} />}>
      <SelectorConParametros />
    </Suspense>
  );
}
