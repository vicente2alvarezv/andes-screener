"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect } from "react";
import { MERCADO_IDS, MERCADOS, mercadoDesdeRuta, type MercadoId } from "@/config/mercados";
import { COOKIE_MERCADO } from "@/config/site";
import { ControlSegmentado, type OpcionSegmento } from "@/components/ui/control-segmentado";
import { IconoMercado } from "@/components/layout/IconoMercado";
import { hrefMercado, type ParamsLectura } from "@/lib/url-state";

const UN_ANO_EN_SEGUNDOS = 60 * 60 * 24 * 365;

function opcionesMercado(params: ParamsLectura | null): OpcionSegmento[] {
  return MERCADO_IDS.map((id) => ({
    id,
    href: hrefMercado(id, params),
    titulo: `${MERCADOS[id].titulo} (atajo: ${MERCADOS[id].atajo.toUpperCase()})`,
    contenido: (
      <>
        {/* En pantallas de 320 px no caben ícono y texto: el texto basta. */}
        <IconoMercado mercado={id} className="max-[359px]:hidden" />
        <span>{MERCADOS[id].nombre}</span>
        <kbd
          aria-hidden="true"
          className="ml-0.5 hidden rounded border border-border px-1 text-2xs leading-4 text-text-subtle lg:inline"
        >
          {MERCADOS[id].atajo.toUpperCase()}
        </kbd>
      </>
    ),
  }));
}

function Selector({ activo, params }: { activo: MercadoId | null; params: ParamsLectura | null }) {
  return (
    <ControlSegmentado
      etiqueta="Mercado"
      opciones={opcionesMercado(params)}
      activo={activo}
      classNameOpcion="px-2 text-xs sm:px-3 sm:text-sm"
    />
  );
}

function SelectorConParametros({ activo }: { activo: MercadoId | null }) {
  // useSearchParams obliga a un límite de Suspense: fuera de él, el periodo se perdería al prerenderizar.
  return <Selector activo={activo} params={useSearchParams()} />;
}

/** Selector Chile | Internacional. Conserva el periodo elegido al cambiar de mercado. */
export function SelectorMercado() {
  const activo = mercadoDesdeRuta(usePathname());

  useEffect(() => {
    if (!activo) return;
    document.cookie = `${COOKIE_MERCADO}=${activo}; path=/; max-age=${UN_ANO_EN_SEGUNDOS}; SameSite=Lax`;
  }, [activo]);

  return (
    <Suspense fallback={<Selector activo={activo} params={null} />}>
      <SelectorConParametros activo={activo} />
    </Suspense>
  );
}
