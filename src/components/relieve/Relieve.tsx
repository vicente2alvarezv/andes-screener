"use client";

import { ChevronLeft, Pointer, Rotate3d } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { enlaceYahoo } from "@/config/enlaces";
import { esModoColor } from "@/config/heatmap";
import { FUTUROS, type SeccionId } from "@/config/mercados";
import { PERIODO_POR_DEFECTO, PERIODOS } from "@/config/periodos";
import { TEXTOS_RELIEVE } from "@/config/relieve";
import type { DatosPlato } from "@/lib/datos/relieve";
import { formatearVariacion } from "@/lib/format";
import { agrupar, armarEscena, cambioDeGrupo } from "@/lib/relieve/escena";
import { hrefConParam, leerPeriodo } from "@/lib/url-state";
import { cn } from "@/lib/utils";
import { Escenario, PlatoVacio } from "./Escenario";
import { TitularRelieve } from "./TitularRelieve";
import { useMotor } from "./useMotor";
import { useParamsAdelantados } from "./useParamsAdelantados";

interface RelieveProps {
  seccion: SeccionId;
  datos: DatosPlato;
  /** Fecha de hoy en Chile (AAAA-MM-DD). */
  hoy: string;
  /** La bolsa está abierta: el movimiento del día todavía ocurre. */
  abierta: boolean;
  /** A qué hora se actualizaron los datos: "hoy, 16:42". */
  actualizado: string | null;
  /** Mapa plano para los navegadores que no dibujan en 3D. */
  respaldo: ReactNode;
}

const CONTROL =
  "pointer-events-auto inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full border border-border-strong bg-surface-2 px-4 text-md font-medium whitespace-nowrap text-text transition-transform active:scale-95";

function Cambio({ valor, activo }: { valor: number | null; activo: boolean }) {
  if (valor === null) return null;
  const texto = formatearVariacion(valor, 1);
  const color = /^[+]/.test(texto) ? "text-positive" : /^−/.test(texto) ? "text-negative" : "";
  return <span className={cn("tabular-nums", !activo && color)}>{texto}</span>;
}

/**
 * Mapa de calor en relieve, sobre un plato que gira: el tamaño de cada bloque es lo que vale la empresa; el
 * color y la altura, cuánto cambió. Deslizar de lado lo gira, tocar un sector lo deja solo y tocar una
 * empresa abre su ficha.
 */
export function Relieve({ seccion, datos, hoy, abierta, actualizado, respaldo }: RelieveProps) {
  const ruta = usePathname();
  const { params, irA } = useParamsAdelantados();
  const periodo = seccion === FUTUROS.id ? PERIODO_POR_DEFECTO : leerPeriodo(params);
  const color = params.get("color");
  const modo = esModoColor(color) ? color : "pct";
  const plano = params.get("vista") === "plano";
  const grupos = useMemo(() => agrupar(datos.piezas), [datos.piezas]);
  const elegido = grupos.find((g) => g.nombre === params.get("sector")) ?? null;
  const grupo = elegido?.nombre ?? null;
  const indice = datos.indice?.variacion[PERIODOS.indexOf(periodo)] ?? null;
  const escena = useMemo(
    () => armarEscena(datos.piezas, { seccion, periodo, modo, grupo, plano, indice }),
    [datos.piezas, seccion, periodo, modo, grupo, plano, indice],
  );

  const contenedor = useRef<HTMLDivElement>(null);
  const arriba = useRef<HTMLDivElement>(null);
  const abajo = useRef<HTMLDivElement>(null);
  const lista = useRef<HTMLUListElement>(null);
  const fila = useRef<HTMLDivElement>(null);
  const [porAbrir, setPorAbrir] = useState<string | null>(null);

  const hrefSector = (nombre: string | null) => hrefConParam(ruta, params, "sector", nombre);
  const alElegir = useRef<(id: string) => void>(() => undefined);
  useEffect(() => {
    alElegir.current = (id) => {
      if (elegido) return setPorAbrir(id);
      const tocado = grupos.find((g) => g.piezas.some((p) => p.id === id));
      if (!tocado) return;
      irA(hrefSector(tocado.nombre));
      // Un sector de una sola empresa no necesita otro toque.
      if (tocado.piezas.length === 1) setPorAbrir(id);
    };
  });
  const { motor, fallo } = useMotor({ contenedor, arriba, abajo }, escena, alElegir);

  // Abre la ficha con el mismo enlace que usa el teclado (ver `FichaAccion` y `FichaFuturo`).
  useEffect(() => {
    if (!porAbrir || !elegido) return;
    const espera = window.setTimeout(() => {
      lista.current?.querySelector<HTMLElement>(`[data-pieza="${CSS.escape(porAbrir)}"]`)?.click();
      setPorAbrir(null);
    }, 0);
    return () => window.clearTimeout(espera);
  }, [porAbrir, elegido]);

  // El sector elegido siempre queda a la vista en la fila de botones.
  useEffect(() => {
    const boton = fila.current?.querySelector<HTMLElement>("[aria-current]");
    fila.current?.scrollTo({ left: boton ? boton.offsetLeft - 5 : 0, behavior: "smooth" });
  }, [grupo]);

  if (fallo) return <div>{respaldo}</div>;

  const textos = TEXTOS_RELIEVE[seccion];
  return (
    <Escenario>
      {!motor && <PlatoVacio />}
      <div
        ref={contenedor}
        // Al tocarlo recibe el foco: así la ficha que abre no aparece marcada como con el teclado.
        tabIndex={-1}
        className={cn(
          "absolute inset-0 transition-opacity duration-500 outline-none",
          !motor && "opacity-0",
        )}
      />

      <div ref={arriba} className="pointer-events-none absolute inset-x-0 top-0">
        <div className="px-4 md:px-6 xl:pr-[40rem]">
          <TitularRelieve
            seccion={seccion}
            datos={datos}
            periodo={periodo}
            grupo={grupo}
            hoy={hoy}
            abierta={abierta}
            actualizado={actualizado}
          />
        </div>
        <nav aria-label="Sectores del mapa" className="mt-3 flex items-center">
          {grupo && (
            <Link
              href={hrefSector(null)}
              scroll={false}
              className={cn(CONTROL, "ml-4 bg-surface-3 pl-2.5 md:ml-6")}
            >
              <ChevronLeft aria-hidden="true" className="size-5" />
              Volver
            </Link>
          )}
          <div
            ref={fila}
            className={cn(
              "pointer-events-auto relative flex min-w-0 [scrollbar-width:none] gap-1.5 overflow-x-auto [mask-image:linear-gradient(90deg,#000_calc(100%-3rem),transparent)] py-0.5 pr-10",
              grupo ? "pl-2" : "pl-4 md:pl-6",
            )}
          >
            {grupos.map(({ nombre, piezas }) => (
              <Link
                key={nombre}
                href={hrefSector(nombre)}
                scroll={false}
                aria-current={nombre === grupo ? "true" : undefined}
                className={cn(CONTROL, nombre === grupo && "border-text bg-text text-bg")}
              >
                {nombre}
                <Cambio valor={cambioDeGrupo(piezas, periodo)} activo={nombre === grupo} />
              </Link>
            ))}
          </div>
        </nav>
      </div>

      <div
        ref={abajo}
        className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 px-4 pb-2 md:px-6 md:pb-4"
      >
        <div className="flex flex-col text-sm font-medium text-text md:flex-row md:gap-6 md:text-md">
          {/* También es un botón: gira el plato sin tener que deslizar. */}
          <button
            type="button"
            onClick={() => motor?.girar(1)}
            onKeyDown={(e) => {
              if (e.key === "ArrowLeft") motor?.girar(-1);
              if (e.key === "ArrowRight") motor?.girar(1);
            }}
            className="pointer-events-auto flex min-h-7 items-center gap-2 text-left"
          >
            <Rotate3d aria-hidden="true" className="size-5 shrink-0" />
            <span className="pointer-fine:hidden">Desliza hacia el lado para girar</span>
            <span className="pointer-coarse:hidden">Arrastra o usa la rueda para girar</span>
          </button>
          <p className="flex min-h-7 items-center gap-2">
            <Pointer aria-hidden="true" className="size-5 shrink-0" />
            {grupo ? textos.tocarPieza : textos.tocarGrupo}
          </p>
        </div>
        <Link
          href={hrefConParam(ruta, params, "vista", plano ? null : "plano")}
          scroll={false}
          className={CONTROL}
        >
          {plano ? "Ver relieve" : "Ver plano"}
        </Link>
      </div>

      {/* Las empresas del sector, para el teclado y los lectores de pantalla. */}
      <ul ref={lista} aria-label={grupo ?? undefined} className="sr-only">
        {elegido?.piezas.map(({ id, simbolo, nombre }) => (
          <li key={id}>
            <a
              href={enlaceYahoo(simbolo)}
              target="_blank"
              rel="noopener noreferrer"
              data-pieza={id}
              {...{ [seccion === FUTUROS.id ? "data-futuro" : "data-accion"]: id }}
              onFocus={() => motor?.senalar(id)}
              onBlur={() => motor?.senalar(null)}
            >
              {nombre} {escena.piezas.find((p) => p.id === id)?.cambio}
            </a>
          </li>
        ))}
      </ul>
    </Escenario>
  );
}
