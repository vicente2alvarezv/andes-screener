"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect } from "react";
import {
  FUTUROS,
  INVERSIONES,
  MERCADO_IDS,
  MERCADOS,
  mercadoDesdeRuta,
  type OpcionMenuId,
} from "@/config/mercados";
import { COOKIE_MERCADO } from "@/config/site";
import { ControlSegmentado, type OpcionSegmento } from "@/components/ui/control-segmentado";
import { IconoMercado } from "@/components/layout/IconoMercado";
import { hrefSeccion, type ParamsLectura } from "@/lib/url-state";

const UN_ANO_EN_SEGUNDOS = 60 * 60 * 24 * 365;

const SECCIONES = [...MERCADO_IDS.map((id) => MERCADOS[id]), FUTUROS, INVERSIONES];

/** Nombres que no caben completos en celulares y tablets. */
const NOMBRE_BREVE: Partial<Record<OpcionMenuId, string>> = {
  internacional: "EE.UU.",
  inversiones: "Inversiones",
};

function opcionesMercado(params: ParamsLectura | null): OpcionSegmento[] {
  return SECCIONES.map(({ id, nombre, titulo, atajo }) => ({
    id,
    href: hrefSeccion(id, params),
    titulo: `${titulo} (atajo: ${atajo.toUpperCase()})`,
    contenido: (
      <>
        <IconoMercado mercado={id} className="max-md:h-3.5" />
        <span className="lg:hidden">{NOMBRE_BREVE[id] ?? nombre}</span>
        <span className="hidden lg:inline">{nombre}</span>
      </>
    ),
  }));
}

function Selector({
  activo,
  params,
}: {
  activo: OpcionMenuId | null;
  params: ParamsLectura | null;
}) {
  return (
    <ControlSegmentado
      etiqueta="Mercado"
      opciones={opcionesMercado(params)}
      activo={activo}
      destacado
      className="w-full md:w-auto"
      // En celular, ícono arriba y texto abajo: así caben las cuatro opciones desde 320 px.
      classNameOpcion="h-13 flex-col gap-1 px-0 text-xs font-semibold sm:h-13 md:h-10 md:flex-row md:gap-2 md:px-3 md:text-md lg:px-4"
    />
  );
}

function SelectorConParametros({ activo }: { activo: OpcionMenuId | null }) {
  // useSearchParams obliga a un límite de Suspense: fuera de él, el periodo se perdería al prerenderizar.
  return <Selector activo={activo} params={useSearchParams()} />;
}

/** Menú principal: Chile, Estados Unidos, Futuros o Mis inversiones. Conserva el periodo al cambiar de mercado. */
export function SelectorMercado() {
  const ruta = usePathname();
  const mercado = mercadoDesdeRuta(ruta);
  const activo = [FUTUROS, INVERSIONES].find((s) => s.ruta === ruta)?.id ?? mercado;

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
