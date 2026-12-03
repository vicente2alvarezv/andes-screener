"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect } from "react";
import {
  FUTUROS,
  MERCADO_IDS,
  MERCADOS,
  mercadoDesdeRuta,
  type SeccionId,
} from "@/config/mercados";
import { COOKIE_MERCADO } from "@/config/site";
import { ControlSegmentado, type OpcionSegmento } from "@/components/ui/control-segmentado";
import { IconoMercado } from "@/components/layout/IconoMercado";
import { hrefSeccion, type ParamsLectura } from "@/lib/url-state";

const UN_ANO_EN_SEGUNDOS = 60 * 60 * 24 * 365;

const SECCIONES = [...MERCADO_IDS.map((id) => MERCADOS[id]), FUTUROS];

function opcionesMercado(params: ParamsLectura | null): OpcionSegmento[] {
  return SECCIONES.map(({ id, nombre, titulo, atajo }) => ({
    id,
    href: hrefSeccion(id, params),
    titulo: `${titulo} (atajo: ${atajo.toUpperCase()})`,
    contenido: (
      <>
        {/* En pantallas de 320 px no caben ícono y texto: el texto basta. */}
        <IconoMercado mercado={id} className="max-[359px]:hidden" />
        {id === "internacional" ? (
          <>
            <span className="sm:hidden">EE.UU.</span>
            <span className="hidden sm:inline">{nombre}</span>
          </>
        ) : (
          <span>{nombre}</span>
        )}
      </>
    ),
  }));
}

function Selector({ activo, params }: { activo: SeccionId | null; params: ParamsLectura | null }) {
  return (
    <ControlSegmentado
      etiqueta="Mercado"
      opciones={opcionesMercado(params)}
      activo={activo}
      destacado
      className="w-full md:w-auto"
      classNameOpcion="h-11 gap-2 px-2 text-md font-semibold sm:h-11 md:h-10 md:px-5"
    />
  );
}

function SelectorConParametros({ activo }: { activo: SeccionId | null }) {
  // useSearchParams obliga a un límite de Suspense: fuera de él, el periodo se perdería al prerenderizar.
  return <Selector activo={activo} params={useSearchParams()} />;
}

/** Menú principal: Chile, Estados Unidos o Futuros. Conserva el periodo al cambiar de mercado. */
export function SelectorMercado() {
  const ruta = usePathname();
  const mercado = mercadoDesdeRuta(ruta);
  const activo = ruta === FUTUROS.ruta ? FUTUROS.id : mercado;

  useEffect(() => {
    if (!mercado) return;
    document.cookie = `${COOKIE_MERCADO}=${mercado}; path=/; max-age=${UN_ANO_EN_SEGUNDOS}; SameSite=Lax`;
  }, [mercado]);

  return (
    <Suspense fallback={<Selector activo={activo} params={null} />}>
      <SelectorConParametros activo={activo} />
    </Suspense>
  );
}
