"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect } from "react";
import {
  FONDOS,
  FUTUROS,
  INVERSIONES,
  MERCADO_IDS,
  MERCADOS,
  mercadoDesdeRuta,
  opcionDesdeRuta,
  type OpcionMenuId,
} from "@/config/mercados";
import { COOKIE_MERCADO } from "@/config/site";
import { ControlSegmentado, type OpcionSegmento } from "@/components/ui/control-segmentado";
import { IconoMercado } from "@/components/layout/IconoMercado";
import { hrefSeccion, type ParamsLectura } from "@/lib/url-state";

const UN_ANO_EN_SEGUNDOS = 60 * 60 * 24 * 365;

const SECCIONES = [...MERCADO_IDS.map((id) => MERCADOS[id]), FUTUROS, FONDOS, INVERSIONES];

/** Nombres que no caben completos en celulares y tablets. */
const NOMBRE_BREVE: Partial<Record<OpcionMenuId, string>> = {
  internacional: "EE.UU.",
  inversiones: "Inversiones",
};

/** Con cinco opciones, bajo 360 px "Inversiones" no cabe junto a "Fondos". */
const NOMBRE_MINIMO: Partial<Record<OpcionMenuId, string>> = {
  inversiones: "Invertir",
};

function opcionesMercado(params: ParamsLectura | null): OpcionSegmento[] {
  return SECCIONES.map(({ id, nombre, titulo, atajo }) => ({
    id,
    href: hrefSeccion(id, params),
    titulo: `${titulo} (atajo: ${atajo.toUpperCase()})`,
    contenido: (
      <>
        <IconoMercado mercado={id} className="max-md:h-3.5" />
        {NOMBRE_MINIMO[id] && <span className="min-[360px]:hidden">{NOMBRE_MINIMO[id]}</span>}
        <span className={NOMBRE_MINIMO[id] ? "max-[359px]:hidden lg:hidden" : "lg:hidden"}>
          {NOMBRE_BREVE[id] ?? nombre}
        </span>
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
      // En celular, ícono arriba y texto abajo: así caben las cinco opciones desde 320 px.
      classNameOpcion="h-13 flex-col gap-1 px-0 text-xs font-semibold sm:h-13 md:h-10 md:flex-row md:gap-2 md:px-3 md:text-md lg:px-4"
    />
  );
}

function SelectorConParametros({ activo }: { activo: OpcionMenuId | null }) {
  // useSearchParams obliga a un límite de Suspense: fuera de él, el periodo se perdería al prerenderizar.
  return <Selector activo={activo} params={useSearchParams()} />;
}

/** Menú principal: Chile, Estados Unidos, Futuros, Fondos o Mis inversiones. Conserva el periodo al cambiar de mercado. */
export function SelectorMercado() {
  // En rutas con un segmento variable (`/fondos/[run]`) la ruta solo se conoce al visitar: mientras
  // tanto se dibuja el menú sin opción marcada.
  return (
    <Suspense fallback={<Selector activo={null} params={null} />}>
      <SelectorConRuta />
    </Suspense>
  );
}

function SelectorConRuta() {
  const ruta = usePathname();
  const mercado = mercadoDesdeRuta(ruta);
  const activo = opcionDesdeRuta(ruta);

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
