import type { ReactNode } from "react";
import { enlaceYahoo } from "@/config/enlaces";
import { cn } from "@/lib/utils";

/** Enlace a una acción: abre su ficha (ver `FichaAccion`) o, sin JavaScript, su página en Yahoo. */
export function EnlaceAccion({
  ticker,
  simbolo,
  className,
  children,
}: {
  ticker: string;
  simbolo: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <a
      href={enlaceYahoo(simbolo)}
      target="_blank"
      rel="noopener noreferrer"
      data-accion={ticker}
      className={cn("hover:underline", className)}
    >
      {children}
    </a>
  );
}
