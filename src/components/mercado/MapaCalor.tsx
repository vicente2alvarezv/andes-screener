import { UMBRAL_COLOR_PCT, UMBRAL_COLOR_SIGMA, type ModoColor } from "@/config/heatmap";
import { enlaceYahoo } from "@/config/enlaces";
import type { MercadoId } from "@/config/mercados";
import type { Periodo } from "@/config/periodos";
import {
  agruparChicos,
  calcularLayout,
  colorCelda,
  intensidad,
  tamanoTexto,
} from "@/lib/calculos/heatmap";
import type { FilaVariacion } from "@/lib/datos/filas";
import {
  formatearMontoAbreviado,
  formatearNumero,
  formatearSigma,
  formatearVariacion,
} from "@/lib/format";
import { cn } from "@/lib/utils";
import type { MonedaNativa } from "@/types/mercado";

/**
 * Dos dibujos del mismo mapa: uno ancho y uno vertical para celular, casi a tamaño real, así los
 * textos se leen sin hacer zoom. Con más acciones, el mapa es más alto.
 */
const LIENZOS: Record<MercadoId, { ancho: Lienzo; celular: Lienzo }> = {
  chile: {
    ancho: { ancho: 960, alto: 560, etiqueta: 18, texto: [10, 24] },
    celular: { ancho: 342, alto: 500, etiqueta: 14, texto: [8, 19] },
  },
  internacional: {
    ancho: { ancho: 960, alto: 680, etiqueta: 18, texto: [9, 28] },
    celular: { ancho: 342, alto: 720, etiqueta: 14, texto: [7.5, 22] },
  },
};

interface Lienzo {
  ancho: number;
  alto: number;
  etiqueta: number;
  /** Tamaño mínimo y máximo del texto de una celda. */
  texto: [number, number];
}

interface MapaCalorProps {
  mercado: MercadoId;
  moneda: MonedaNativa;
  filas: readonly FilaVariacion[];
  periodo: Periodo;
  modo: ModoColor;
}

function intensidadDe(fila: FilaVariacion, periodo: Periodo, modo: ModoColor): number | null {
  if (modo === "sigma") {
    return fila.sorpresa === null ? null : intensidad(fila.sorpresa, UMBRAL_COLOR_SIGMA);
  }
  return fila.variacion === null ? null : intensidad(fila.variacion, UMBRAL_COLOR_PCT[periodo]);
}

function etiquetaValor(fila: FilaVariacion, modo: ModoColor): string {
  if (modo === "sigma") return fila.sorpresa === null ? "—" : formatearSigma(fila.sorpresa);
  if (fila.variacion === null) return "—";
  return `${fila.aproximada ? "≈" : ""}${formatearVariacion(fila.variacion)}`;
}

function descripcion(fila: FilaVariacion, moneda: MonedaNativa): string {
  const lineas = [`${fila.nombre} (${fila.ticker})`, fila.sector];
  lineas.push(
    `Variación: ${fila.variacion === null ? "sin dato" : formatearVariacion(fila.variacion)}${fila.aproximada ? " (aproximada)" : ""}`,
  );
  if (fila.sorpresa !== null) lineas.push(`Sorpresa: ${formatearSigma(fila.sorpresa)}`);
  if (fila.volumenRelativo !== null) {
    lineas.push(`Volumen relativo: ${formatearNumero(fila.volumenRelativo, 1, 1)}×`);
  }
  if (fila.capitalizacion !== null) {
    lineas.push(`Capitalización: ${formatearMontoAbreviado(fila.capitalizacion, moneda)}`);
  }
  return lineas.join("\n");
}

function Leyenda({ periodo, modo }: { periodo: Periodo; modo: ModoColor }) {
  const umbral =
    modo === "sigma"
      ? `${UMBRAL_COLOR_SIGMA}σ`
      : formatearVariacion(UMBRAL_COLOR_PCT[periodo]).replace("+", "");
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-2xs text-text-subtle">
      <span className="tabular-nums">−{umbral}</span>
      <span
        aria-hidden="true"
        className="h-2 w-32 rounded-full"
        style={{
          background:
            "linear-gradient(to right, var(--heat-neg), var(--heat-neutral), var(--heat-pos))",
        }}
      />
      <span className="tabular-nums">+{umbral}</span>
      {modo === "sigma" && (
        <span>Normal (&lt;1σ) · Notable (1–2σ) · Inusual (2–3σ) · Excepcional (≥3σ)</span>
      )}
      <span>Toca una acción para ver su detalle.</span>
    </div>
  );
}

function Dibujo({
  lienzo,
  filas,
  periodo,
  modo,
  moneda,
  className,
}: Omit<MapaCalorProps, "mercado"> & { lienzo: Lienzo; className: string }) {
  const porTicker = new Map(filas.map((f) => [f.ticker, f]));
  const layout = calcularLayout(
    agruparChicos(
      filas.map((f) => ({ id: f.ticker, grupo: f.sector, peso: f.capitalizacion ?? 0 })),
    ),
    lienzo.ancho,
    lienzo.alto,
    lienzo.etiqueta,
  );
  const letraSector = lienzo.etiqueta - 5;
  const [minimo, maximo] = lienzo.texto;

  return (
    <svg
      viewBox={`0 0 ${lienzo.ancho} ${lienzo.alto}`}
      role="group"
      aria-label="Mapa de calor por sector"
      className={cn("h-auto w-full", className)}
    >
      {layout.grupos.map((g) => {
        const caben = Math.floor((g.ancho - 6) / (letraSector * 0.58));
        return (
          <text
            key={g.nombre}
            x={g.x + 3}
            y={g.y + lienzo.etiqueta - 5}
            fontSize={letraSector}
            className="fill-text-muted font-medium"
          >
            {g.nombre.length <= caben
              ? g.nombre
              : caben >= 4
                ? `${g.nombre.slice(0, caben - 1)}…`
                : ""}
          </text>
        );
      })}
      {layout.celdas.map((c) => {
        const fila = porTicker.get(c.id)!;
        const valor = etiquetaValor(fila, modo);
        const texto = tamanoTexto(c, fila.ticker, valor, minimo, maximo);
        const cx = c.x + c.ancho / 2;
        const cy = c.y + c.alto / 2;
        return (
          <a
            key={c.id}
            href={enlaceYahoo(fila.simbolo)}
            target="_blank"
            rel="noopener noreferrer"
            data-accion={fila.ticker}
            aria-label={`${fila.nombre}: ${valor}`}
            className="cursor-pointer outline-none hover:opacity-85 [&:focus-visible>rect]:stroke-text"
          >
            <title>{descripcion(fila, moneda)}</title>
            <rect
              x={c.x}
              y={c.y}
              width={c.ancho}
              height={c.alto}
              rx={2}
              strokeWidth={2}
              style={{
                fill: colorCelda(intensidadDe(fila, periodo, modo)),
                transition: "fill 250ms",
              }}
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
                  {fila.ticker}
                </tspan>
                {texto.conValor && (
                  <tspan x={cx} y={cy + texto.tamano * 0.95} fontSize={texto.tamano * 0.8}>
                    {valor}
                  </tspan>
                )}
              </text>
            )}
          </a>
        );
      })}
    </svg>
  );
}

/**
 * Mapa de calor por sector. Tamaño = capitalización, color = variación del periodo (o sorpresa en
 * σ, idea 1). Tocar una acción abre su ficha (ver `FichaAccion`).
 */
export function MapaCalor({ mercado, ...datos }: MapaCalorProps) {
  const sinTamano = datos.filas.filter((f) => f.capitalizacion === null);
  return (
    <div className="flex flex-col gap-3">
      <Dibujo {...datos} lienzo={LIENZOS[mercado].ancho} className="hidden md:block" />
      {/* En celular ocupa casi todo el ancho del panel. */}
      <div className="-mx-2.5 md:hidden">
        <Dibujo {...datos} lienzo={LIENZOS[mercado].celular} className="block" />
      </div>
      <Leyenda periodo={datos.periodo} modo={datos.modo} />
      {sinTamano.length > 0 && (
        <p className="text-2xs text-text-subtle">
          Sin capitalización informada por la fuente (no aparecen en el mapa):{" "}
          {sinTamano.map((f) => f.ticker).join(", ")}.
        </p>
      )}
    </div>
  );
}
