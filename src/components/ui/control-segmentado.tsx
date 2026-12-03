import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface OpcionSegmento {
  id: string;
  href: string;
  contenido: ReactNode;
  /** Tooltip con el nombre completo cuando `contenido` es abreviado. */
  titulo?: string;
}

interface ControlSegmentadoProps {
  opciones: readonly OpcionSegmento[];
  /** `null` mientras no se conoce la opción activa (por ejemplo, antes de leer la URL). */
  activo: string | null;
  etiqueta: string;
  /** Mantener la posición de scroll al cambiar de opción. */
  conservarScroll?: boolean;
  /** Opción activa con el color de marca y las demás en texto pleno: para el menú principal. */
  destacado?: boolean;
  className?: string;
  classNameOpcion?: string;
}

/**
 * Selector tipo "pill" hecho de enlaces: cada opción es una URL compartible.
 * Las columnas tienen el mismo ancho para que el indicador activo se deslice
 * con un simple `translateX`, sin medir el DOM.
 */
export function ControlSegmentado({
  opciones,
  activo,
  etiqueta,
  conservarScroll = false,
  destacado = false,
  className,
  classNameOpcion,
}: ControlSegmentadoProps) {
  const indiceActivo = opciones.findIndex((opcion) => opcion.id === activo);

  return (
    <nav aria-label={etiqueta} className={cn("shrink-0", className)}>
      <ul
        className={cn(
          "relative grid rounded-lg border p-0.5",
          destacado ? "border-border-strong bg-surface-2" : "border-border bg-surface",
        )}
        style={{ gridTemplateColumns: `repeat(${opciones.length}, minmax(0, 1fr))` }}
      >
        <li
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute inset-y-0.5 left-0.5 rounded-md shadow-[0_1px_2px_oklch(0_0_0/0.25)] transition-[transform,opacity] duration-200 ease-suave",
            destacado ? "bg-primary" : "border border-border-strong bg-surface-3",
            indiceActivo === -1 && "opacity-0",
          )}
          style={{
            width: `calc((100% - 0.25rem) / ${opciones.length})`,
            transform: `translateX(${Math.max(indiceActivo, 0) * 100}%)`,
          }}
        />
        {opciones.map((opcion) => {
          const esActiva = opcion.id === activo;
          return (
            <li key={opcion.id} className="relative">
              <Link
                href={opcion.href}
                scroll={!conservarScroll}
                aria-current={esActiva ? "page" : undefined}
                title={opcion.titulo}
                className={cn(
                  "flex h-9 items-center justify-center gap-1.5 rounded-md px-2.5 text-sm font-medium whitespace-nowrap text-text-muted transition-colors duration-150 hover:text-text sm:h-7",
                  esActiva && "text-text",
                  destacado &&
                    (esActiva
                      ? "text-primary-foreground hover:text-primary-foreground"
                      : "text-text"),
                  classNameOpcion,
                )}
              >
                {opcion.contenido}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
