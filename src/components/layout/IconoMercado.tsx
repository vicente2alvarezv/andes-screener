import { ChartPie, Clock, PiggyBank } from "lucide-react";
import { MarcaCumbre } from "@/components/inversiones/Cumbre";
import { AFP, FONDOS, INVERSIONES, type OpcionMenuId } from "@/config/mercados";
import { cn } from "@/lib/utils";

/**
 * Bandera de Chile dibujada en SVG: los emojis de bandera no se ven en Windows
 * (muestran las letras "CL"), así que no dependemos de ellos.
 */
function BanderaChile({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 18 12" aria-hidden="true" className={cn("h-3 w-[18px] shrink-0", className)}>
      <clipPath id="bandera-chile-borde">
        <rect width="18" height="12" rx="2" />
      </clipPath>
      <g clipPath="url(#bandera-chile-borde)">
        <rect width="18" height="12" fill="#fff" />
        <rect y="6" width="18" height="6" fill="#d52b1e" />
        <rect width="6" height="6" fill="#0039a6" />
        <path
          d="M3 1.55l.62 1.9h2l-1.62 1.17.62 1.9L3 5.35 1.38 6.52 2 4.62.38 3.45h2z"
          fill="#fff"
        />
      </g>
      <rect
        x="0.25"
        y="0.25"
        width="17.5"
        height="11.5"
        rx="1.75"
        fill="none"
        stroke="currentColor"
        strokeOpacity="0.18"
        strokeWidth="0.5"
      />
    </svg>
  );
}

/** Bandera de EE.UU. simplificada: franjas y cantón azul con puntos en vez de estrellas. */
function BanderaUsa({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 18 12" aria-hidden="true" className={cn("h-3 w-[18px] shrink-0", className)}>
      <clipPath id="bandera-usa-borde">
        <rect width="18" height="12" rx="2" />
      </clipPath>
      <g clipPath="url(#bandera-usa-borde)">
        <rect width="18" height="12" fill="#fff" />
        {[0, 2, 4, 6].map((i) => (
          <rect key={i} y={(i * 12) / 7} width="18" height={12 / 7} fill="#b22234" />
        ))}
        <rect width="8" height={(4 * 12) / 7} fill="#3c3b6e" />
        {[1.4, 4, 6.6].flatMap((x) =>
          [1.5, 3.4, 5.3].map((y) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r="0.5" fill="#fff" />
          )),
        )}
      </g>
    </svg>
  );
}

export function IconoMercado({
  mercado,
  className,
}: {
  mercado: OpcionMenuId;
  className?: string;
}) {
  if (mercado === "chile") return <BanderaChile className={className} />;
  if (mercado === "internacional") return <BanderaUsa className={className} />;
  // Cumbre va con su propia marca en azul hielo: así se distingue en el menú como sitio hermano (D53).
  if (mercado === INVERSIONES.id)
    return <MarcaCumbre className={cn("size-4 max-md:size-3.5", className)} />;
  const Icono = mercado === FONDOS.id ? ChartPie : mercado === AFP.id ? PiggyBank : Clock;
  return (
    <Icono aria-hidden="true" className={cn("size-3.5 shrink-0", className)} strokeWidth={2} />
  );
}
