import { cn } from "@/lib/utils";

interface SparklineProps {
  valores: readonly number[] | null;
  ancho?: number;
  alto?: number;
  className?: string;
}

/** Mini gráfico en SVG propio: verde si terminó arriba de donde partió, rojo si abajo. */
export function Sparkline({ valores, ancho = 96, alto = 28, className }: SparklineProps) {
  if (!valores || valores.length < 2) return null;
  const minimo = Math.min(...valores);
  const maximo = Math.max(...valores);
  const rango = maximo - minimo || 1;
  const margen = 2;
  const puntos = valores
    .map((v, i) => {
      const x = (i / (valores.length - 1)) * ancho;
      const y = margen + (1 - (v - minimo) / rango) * (alto - margen * 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
  const sube = valores.at(-1)! >= valores[0]!;

  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${ancho} ${alto}`}
      width={ancho}
      height={alto}
      className={cn("overflow-visible", sube ? "text-positive" : "text-negative", className)}
    >
      <polyline
        points={puntos}
        fill="none"
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinejoin="round"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
