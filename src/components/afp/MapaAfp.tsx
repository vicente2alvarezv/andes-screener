"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import {
  DESCRIPCION_FONDO,
  FONDO_POR_DEFECTO,
  PERIODO_AFP_POR_DEFECTO,
  PERIODOS_AFP,
  UMBRAL_COLOR_AFP,
  type PeriodoAfp,
} from "@/config/afp";
import { celdasMapaAfp, formatearRentabilidad, type CeldaAfp } from "@/lib/afp-vista";
import type { ResumenAfp } from "@/lib/calculos/afp";
import { calcularLayout, tamanoTexto } from "@/lib/calculos/heatmap";
import { formatearFecha, formatearMontoAbreviado, formatearNumero } from "@/lib/format";
import type { Rentabilidad, TipoFondo } from "@/lib/providers/sp-afp";
import { cn } from "@/lib/utils";
import { Variacion } from "@/components/mercado/Variacion";

const FONDOS: readonly TipoFondo[] = ["A", "B", "C", "D", "E"];

const esFondo = (v: string | null): v is TipoFondo => FONDOS.includes(v as TipoFondo);
const esPeriodo = (v: string | null): v is PeriodoAfp => PERIODOS_AFP.some((p) => p.id === v);

interface Lienzo {
  ancho: number;
  alto: number;
  texto: [number, number];
}

const LIENZOS: { ancho: Lienzo; celular: Lienzo } = {
  ancho: { ancho: 1280, alto: 420, texto: [12, 26] },
  celular: { ancho: 342, alto: 340, texto: [10, 22] },
};

function Dibujo({
  celdas,
  lienzo,
  className,
}: {
  celdas: readonly CeldaAfp[];
  lienzo: Lienzo;
  className: string;
}) {
  const porId = new Map(celdas.map((c) => [c.id, c]));
  const layout = calcularLayout(
    celdas.map((c) => ({ id: c.id, grupo: "afp", peso: c.peso })),
    lienzo.ancho,
    lienzo.alto,
    0,
  );
  const [minimo, maximo] = lienzo.texto;
  return (
    <svg
      viewBox={`0 0 ${lienzo.ancho} ${lienzo.alto}`}
      role="group"
      aria-label="Mapa de las AFP: tamaño según patrimonio del fondo, color según rentabilidad real"
      className={cn("h-auto w-full", className)}
    >
      {layout.celdas.map((r) => {
        const c = porId.get(r.id)!;
        const texto = tamanoTexto(r, c.nombre, c.etiqueta, minimo, maximo);
        const cx = r.x + r.ancho / 2;
        const cy = r.y + r.alto / 2;
        return (
          <Link
            key={r.id}
            href={`/afp/${c.id}`}
            aria-label={c.descripcion}
            className="cursor-pointer outline-none hover:opacity-85 [&:focus-visible>rect]:stroke-text"
          >
            <title>{c.descripcion}</title>
            <rect
              x={r.x}
              y={r.y}
              width={r.ancho}
              height={r.alto}
              rx={3}
              strokeWidth={2}
              style={{ fill: c.color, transition: "fill 250ms" }}
            />
            {texto && (
              <text
                textAnchor="middle"
                transform={texto.vertical ? `rotate(-90 ${cx} ${cy})` : undefined}
                className="fill-text tabular-nums"
              >
                <tspan
                  x={cx}
                  y={cy + texto.tamano * (texto.conValor ? -0.1 : 0.35)}
                  fontSize={texto.tamano}
                  className="font-semibold"
                >
                  {c.nombre}
                </tspan>
                {texto.conValor && (
                  <tspan x={cx} y={cy + texto.tamano * 0.95} fontSize={texto.tamano * 0.8}>
                    {c.etiqueta}
                  </tspan>
                )}
              </text>
            )}
          </Link>
        );
      })}
    </svg>
  );
}

function Chips<T extends string>({
  etiqueta,
  opciones,
  activo,
  onCambio,
}: {
  etiqueta: string;
  opciones: readonly { id: T; nombre: string }[];
  activo: T;
  onCambio: (id: T) => void;
}) {
  return (
    <div role="group" aria-label={etiqueta} className="flex flex-wrap gap-2">
      {opciones.map((o) => (
        <button
          key={o.id}
          type="button"
          aria-pressed={activo === o.id}
          onClick={() => onCambio(o.id)}
          className={cn(
            "flex h-11 min-w-11 shrink-0 items-center justify-center rounded-full border px-4 text-sm font-medium transition-colors duration-150",
            activo === o.id
              ? "border-primary bg-primary text-primary-foreground"
              : "border-border-strong bg-surface text-text hover:bg-surface-2",
          )}
        >
          {o.nombre}
        </button>
      ))}
    </div>
  );
}

export interface PropsMapaAfp {
  afps: readonly ResumenAfp[];
  sistema: Record<TipoFondo, Rentabilidad> | null;
  rotulos: Record<PeriodoAfp, string> | null;
  fechaComun: Record<TipoFondo, string | null>;
}

/**
 * Las 7 AFP en un mapa de calor: tamaño = patrimonio del fondo elegido, color = su rentabilidad
 * real en el periodo elegido. Fondo y periodo viven en `?fondo=` y `?periodo=`.
 */
export function MapaAfp({ afps, sistema, rotulos, fechaComun }: PropsMapaAfp) {
  const params = useSearchParams();
  const [fondo, setFondo] = useState<TipoFondo>(() => {
    const v = params.get("fondo");
    return esFondo(v) ? v : FONDO_POR_DEFECTO;
  });
  const [periodo, setPeriodo] = useState<PeriodoAfp>(() => {
    const v = params.get("periodo");
    return esPeriodo(v) ? v : PERIODO_AFP_POR_DEFECTO;
  });

  const recordar = (f: TipoFondo, p: PeriodoAfp) => {
    const siguiente = new URLSearchParams();
    if (f !== FONDO_POR_DEFECTO) siguiente.set("fondo", f);
    if (p !== PERIODO_AFP_POR_DEFECTO) siguiente.set("periodo", p);
    const query = siguiente.toString();
    window.history.replaceState(null, "", query ? `?${query}` : window.location.pathname);
  };

  const celdas = celdasMapaAfp(afps, fondo, periodo);
  const valorSistema = sistema?.[fondo][periodo] ?? null;
  const fecha = fechaComun[fondo];
  const umbral = UMBRAL_COLOR_AFP[periodo];

  return (
    <section aria-labelledby="mapa-afp" className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 id="mapa-afp" className="text-xl font-semibold text-text">
          Las 7 AFP en el fondo {fondo}
        </h2>
        <p className="max-w-3xl text-md text-text-muted">
          Cada cuadro es una AFP: su tamaño es cuánto dinero administra en este fondo y su color,
          cuánto rentó por sobre la inflación. Toca una para ver sus cinco fondos.
        </p>
      </div>

      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <Chips
          etiqueta="Fondo"
          opciones={FONDOS.map((f) => ({ id: f, nombre: `Fondo ${f}` }))}
          activo={fondo}
          onCambio={(f) => {
            setFondo(f);
            recordar(f, periodo);
          }}
        />
        <Chips
          etiqueta="Periodo"
          opciones={PERIODOS_AFP}
          activo={periodo}
          onCambio={(p) => {
            setPeriodo(p);
            recordar(fondo, p);
          }}
        />
      </div>

      <div className="rounded-lg border border-border bg-surface p-2 md:p-3">
        {celdas.length > 0 ? (
          <>
            <Dibujo celdas={celdas} lienzo={LIENZOS.ancho} className="hidden md:block" />
            <Dibujo celdas={celdas} lienzo={LIENZOS.celular} className="block md:hidden" />
          </>
        ) : (
          <p className="p-4 text-sm text-text-muted">
            La Superintendencia no entregó el patrimonio de este fondo, así que no hay mapa por
            ahora. Abajo están las cifras que sí llegaron.
          </p>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-2xs text-text-subtle">
        <span className="tabular-nums">−{formatearNumero(umbral)}%</span>
        <span
          aria-hidden="true"
          className="h-2 w-32 rounded-full"
          style={{
            background:
              "linear-gradient(to right, var(--heat-neg), var(--heat-neutral), var(--heat-pos))",
          }}
        />
        <span className="tabular-nums">+{formatearNumero(umbral)}%</span>
        <span>
          Rentabilidad real (descontada la inflación con la UF)
          {rotulos && `, ${rotulos[periodo]}`}.
        </span>
        {fecha && <span>Tamaño = patrimonio al {formatearFecha(fecha)}.</span>}
      </div>

      <ul
        aria-label={`Fondo ${fondo} por AFP`}
        className="grid grid-cols-1 gap-x-8 sm:grid-cols-2 lg:grid-cols-4"
      >
        {afps.map((afp) => {
          const f = afp.fondos.find((x) => x.tipo === fondo)!;
          return (
            <li key={afp.id}>
              <Link
                href={`/afp/${afp.id}`}
                className="flex h-11 items-center justify-between gap-3 border-b border-border text-sm hover:bg-surface-2"
              >
                <span className="font-medium text-text">{afp.nombre}</span>
                <span className="flex items-center gap-3">
                  <span className="text-text-muted tabular-nums">
                    {f.patrimonioComun ? formatearMontoAbreviado(f.patrimonioComun, "CLP") : "—"}
                  </span>
                  <Variacion
                    valor={
                      f.rentabilidad?.[periodo] != null ? f.rentabilidad[periodo]! / 100 : null
                    }
                    className="w-16 text-right font-semibold"
                  />
                </span>
              </Link>
            </li>
          );
        })}
        <li className="flex h-11 items-center justify-between gap-3 border-b border-border text-sm">
          <span className="text-text-muted">Todas las AFP</span>
          <span className="flex items-center gap-3">
            <span className="text-xs text-text-subtle">promedio del sistema</span>
            {valorSistema !== null ? (
              <span className="w-16 text-right text-text-muted tabular-nums">
                {formatearRentabilidad(valorSistema)}
              </span>
            ) : (
              <span className="w-16 text-right text-text-subtle">—</span>
            )}
          </span>
        </li>
      </ul>
      <p className="text-xs text-text-subtle">
        {DESCRIPCION_FONDO[fondo].riesgo}: {DESCRIPCION_FONDO[fondo].resumen.toLowerCase()} Las AFP
        van en orden alfabético.
      </p>
    </section>
  );
}
