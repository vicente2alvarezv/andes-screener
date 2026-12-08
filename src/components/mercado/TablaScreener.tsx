import { ArrowDown, ArrowUp } from "lucide-react";
import Link from "next/link";
import type { FilaVariacion } from "@/lib/datos/filas";
import {
  formatearMontoAbreviado,
  formatearNumero,
  formatearPorcentaje,
  formatearPrecio,
  formatearSigma,
} from "@/lib/format";
import { escribirOrden, ordenarFilas, type CampoOrden, type Orden } from "@/lib/orden";
import { cn } from "@/lib/utils";
import type { MonedaNativa } from "@/types/mercado";
import { EnlaceAccion } from "./EnlaceAccion";
import { PrecioVivo, VariacionViva } from "./PreciosEnVivo";
import { Sparkline } from "./Sparkline";
import { TEXTO_APROXIMADA } from "./Variacion";

interface Columna {
  titulo: string;
  campo?: CampoOrden;
  alineacion?: "izquierda" | "derecha";
  className?: string;
}

const COLUMNAS: Columna[] = [
  { titulo: "Acción", campo: "ticker", alineacion: "izquierda" },
  { titulo: "Sector", alineacion: "izquierda", className: "hidden lg:table-cell" },
  { titulo: "Precio" },
  { titulo: "Var. %", campo: "variacion" },
  { titulo: "Sorpresa", campo: "sorpresa" },
  { titulo: "Tendencia", className: "hidden md:table-cell" },
  { titulo: "Vol. rel.", campo: "volumenRelativo" },
  { titulo: "Monto", campo: "montoTransado" },
  { titulo: "Capitalización", campo: "capitalizacion" },
  { titulo: "P/U", campo: "pu" },
  { titulo: "Div.", campo: "dividendYield" },
  { titulo: "52 semanas", className: "hidden xl:table-cell" },
];

/** Dónde está el precio dentro de su rango de 52 semanas, como barra. */
function Rango52({ fila, moneda }: { fila: FilaVariacion; moneda: MonedaNativa }) {
  const { minimo52, maximo52, precio } = fila;
  if (minimo52 === null || maximo52 === null || precio === null || maximo52 <= minimo52) {
    return <span className="text-text-subtle">—</span>;
  }
  const posicion = Math.min(1, Math.max(0, (precio - minimo52) / (maximo52 - minimo52)));
  return (
    <span
      className="ml-auto block w-24"
      title={`Mín. ${formatearPrecio(minimo52, moneda)} · Máx. ${formatearPrecio(maximo52, moneda)}`}
    >
      <span className="relative block h-1.5 rounded-full bg-surface-3">
        <span
          className="absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-bg bg-primary"
          style={{ left: `${posicion * 100}%` }}
        />
      </span>
      <span className="sr-only">
        {formatearNumero(posicion * 100)} % del rango entre el mínimo y el máximo de 52 semanas
      </span>
    </span>
  );
}

const guion = <span className="text-text-subtle">—</span>;

interface TablaScreenerProps {
  filas: readonly FilaVariacion[];
  moneda: MonedaNativa;
  orden: Orden;
  /** URL de la página con otro valor de `?orden=`. */
  hrefOrden: (orden: string) => string;
}

/** Tabla completa del mercado. Ordenar es un enlace: la vista ordenada se puede compartir. */
export function TablaScreener({ filas, moneda, orden, hrefOrden }: TablaScreenerProps) {
  const ordenadas = ordenarFilas(filas, orden);
  return (
    <div className="flex flex-col gap-2">
      <div className="overflow-x-auto rounded-lg border border-border">
        <table className="w-full min-w-[880px] border-collapse text-sm">
          <thead className="sticky top-0 z-10 bg-surface-2 text-2xs text-text-muted">
            <tr>
              {COLUMNAS.map((col, i) => {
                const activa = col.campo === orden.campo;
                const siguiente: Orden = {
                  campo: col.campo ?? orden.campo,
                  direccion:
                    activa && orden.direccion === "desc"
                      ? "asc"
                      : col.campo === "ticker"
                        ? "asc"
                        : "desc",
                };
                return (
                  <th
                    key={col.titulo}
                    scope="col"
                    aria-sort={
                      activa ? (orden.direccion === "asc" ? "ascending" : "descending") : undefined
                    }
                    className={cn(
                      "px-3 py-2 font-medium whitespace-nowrap",
                      col.alineacion === "izquierda" ? "text-left" : "text-right",
                      i === 0 && "sticky left-0 bg-surface-2",
                      col.className,
                    )}
                  >
                    {col.campo ? (
                      <Link
                        href={hrefOrden(escribirOrden(siguiente))}
                        scroll={false}
                        className={cn(
                          "inline-flex items-center gap-1 hover:text-text",
                          activa && "text-text",
                        )}
                      >
                        {col.titulo}
                        {activa &&
                          (orden.direccion === "asc" ? (
                            <ArrowUp aria-hidden="true" className="size-3" />
                          ) : (
                            <ArrowDown aria-hidden="true" className="size-3" />
                          ))}
                      </Link>
                    ) : (
                      col.titulo
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {ordenadas.map((f) => (
              <tr key={f.ticker} className="border-t border-border hover:bg-surface-2/60">
                <th
                  scope="row"
                  className="sticky left-0 bg-surface px-3 py-2 text-left font-normal"
                >
                  <EnlaceAccion ticker={f.ticker} simbolo={f.simbolo} className="block">
                    <span className="block font-semibold text-text">{f.ticker}</span>
                    <span className="block max-w-40 truncate text-2xs text-text-muted">
                      {f.nombreCorto}
                    </span>
                  </EnlaceAccion>
                </th>
                <td className="hidden px-3 py-2 text-xs text-text-muted lg:table-cell">
                  {f.sector}
                </td>
                <td className="px-3 py-2 text-right font-mono text-xs text-text tabular-nums">
                  <PrecioVivo
                    simbolo={f.simbolo}
                    precio={f.precio}
                    hora={f.horaPrecio}
                    moneda={moneda}
                  />
                </td>
                <td className="px-3 py-2 text-right font-mono text-xs">
                  <VariacionViva
                    simbolo={f.simbolo}
                    precio={f.precio}
                    hora={f.horaPrecio}
                    valor={f.variacion}
                    aproximada={f.aproximada}
                    motivo={f.motivo}
                  />
                </td>
                <td className="px-3 py-2 text-right font-mono text-xs text-text-muted tabular-nums">
                  {f.sorpresa === null ? guion : formatearSigma(f.sorpresa)}
                </td>
                <td className="hidden px-3 py-2 md:table-cell">
                  {f.trayectoria ? (
                    <Sparkline valores={f.trayectoria} ancho={72} alto={22} className="ml-auto" />
                  ) : (
                    <span className="block text-right">{guion}</span>
                  )}
                </td>
                <td className="px-3 py-2 text-right font-mono text-xs text-text-muted tabular-nums">
                  {f.volumenRelativo === null
                    ? guion
                    : `${formatearNumero(f.volumenRelativo, 1, 1)}×`}
                </td>
                <td className="px-3 py-2 text-right font-mono text-xs text-text-muted tabular-nums">
                  {f.montoTransado === null
                    ? guion
                    : formatearMontoAbreviado(f.montoTransado, moneda)}
                </td>
                <td className="px-3 py-2 text-right font-mono text-xs text-text tabular-nums">
                  {f.capitalizacion === null
                    ? guion
                    : formatearMontoAbreviado(f.capitalizacion, moneda)}
                </td>
                <td className="px-3 py-2 text-right font-mono text-xs text-text-muted tabular-nums">
                  {f.pu === null ? guion : formatearNumero(f.pu, 1, 1)}
                </td>
                <td className="px-3 py-2 text-right font-mono text-xs text-text-muted tabular-nums">
                  {f.dividendYield === null ? guion : formatearPorcentaje(f.dividendYield, 1)}
                </td>
                <td className="hidden px-3 py-2 xl:table-cell">
                  <Rango52 fila={f} moneda={moneda} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-2xs text-text-subtle">
        Precios en {moneda === "CLP" ? "pesos" : "dólares"}. Sorpresa: movimiento medido en
        desviaciones típicas de la propia acción. Vol. rel.: volumen frente a su promedio. ≈{" "}
        {TEXTO_APROXIMADA}
      </p>
    </div>
  );
}
