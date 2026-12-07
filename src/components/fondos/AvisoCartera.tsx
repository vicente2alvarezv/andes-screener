import { Info } from "lucide-react";
import { cierreDeMes } from "./datos-comunes";

/** Deja claro de cuándo es la cartera y que no es una recomendación. */
export function AvisoCartera({ periodo, url }: { periodo: string; url: string }) {
  return (
    <p className="flex items-start gap-2.5 rounded-lg border border-border bg-surface px-3.5 py-2.5 text-sm text-text-muted">
      <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-text-subtle" />
      <span>
        Cartera al <strong className="font-medium text-text">{cierreDeMes(periodo)}</strong>,
        informada por cada fondo a la{" "}
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="text-text underline underline-offset-2"
        >
          CMF
        </a>
        . No es la cartera de hoy ni una recomendación de inversión.
      </span>
    </p>
  );
}
