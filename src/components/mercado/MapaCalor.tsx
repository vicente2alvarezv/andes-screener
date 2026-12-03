import { UMBRAL_COLOR_PCT, UMBRAL_COLOR_SIGMA, type ModoColor } from "@/config/heatmap";
import type { Periodo } from "@/config/periodos";
import { calcularLayout, colorCelda, intensidad } from "@/lib/calculos/heatmap";
import type { FilaVariacion } from "@/lib/datos/filas";
import {
  formatearMontoAbreviado,
  formatearNumero,
  formatearSigma,
  formatearVariacion,
} from "@/lib/format";

const ANCHO = 960;
const ALTO = 560;

interface MapaCalorProps {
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

function etiquetaValor(fila: FilaVariacion, modo: ModoColor, amplia: boolean): string {
  if (fila.variacion === null) return "—";
  const pct = `${fila.aproximada ? "≈" : ""}${formatearVariacion(fila.variacion)}`;
  if (modo === "pct") return pct;
  const sigma = fila.sorpresa === null ? "—" : formatearSigma(fila.sorpresa);
  return amplia ? `${pct} · ${sigma}` : sigma;
}

function descripcion(fila: FilaVariacion): string {
  const lineas = [`${fila.nombre} (${fila.ticker})`, fila.sector];
  lineas.push(
    `Variación: ${fila.variacion === null ? "sin dato" : formatearVariacion(fila.variacion)}${fila.aproximada ? " (aproximada)" : ""}`,
  );
  if (fila.sorpresa !== null) lineas.push(`Sorpresa: ${formatearSigma(fila.sorpresa)}`);
  if (fila.volumenRelativo !== null) {
    lineas.push(`Volumen relativo: ${formatearNumero(fila.volumenRelativo, 1, 1)}×`);
  }
  if (fila.capitalizacion !== null) {
    lineas.push(`Capitalización: ${formatearMontoAbreviado(fila.capitalizacion, "CLP")}`);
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
    </div>
  );
}

/**
 * Mapa de calor por sector. Tamaño = capitalización, color = variación del periodo (o sorpresa en
 * σ, idea 1). En pantallas chicas se convierte en una lista agrupada por sector (§4.5).
 */
export function MapaCalor({ filas, periodo, modo }: MapaCalorProps) {
  const porTicker = new Map(filas.map((f) => [f.ticker, f]));
  const layout = calcularLayout(
    filas.map((f) => ({ id: f.ticker, grupo: f.sector, peso: f.capitalizacion ?? 0 })),
    ANCHO,
    ALTO,
  );
  const sinTamano = filas.filter((f) => f.capitalizacion === null);
  const sectores = layout.grupos.map((g) => g.nombre);

  return (
    <div className="flex flex-col gap-3">
      <svg
        viewBox={`0 0 ${ANCHO} ${ALTO}`}
        role="img"
        aria-label="Mapa de calor del mercado chileno por sector"
        className="hidden h-auto w-full md:block"
      >
        {layout.grupos.map((g) => (
          <text
            key={g.nombre}
            x={g.x + 4}
            y={g.y + 13}
            className="fill-text-muted text-[11px] font-medium"
          >
            {g.ancho > 70 ? g.nombre : g.ancho > 30 ? `${g.nombre.slice(0, 4)}…` : ""}
          </text>
        ))}
        {layout.celdas.map((c) => {
          const fila = porTicker.get(c.id)!;
          const grande = c.ancho >= 48 && c.alto >= 34;
          const amplia = c.ancho >= 120 && c.alto >= 60;
          const cx = c.x + c.ancho / 2;
          const cy = c.y + c.alto / 2;
          return (
            <g key={c.id}>
              <title>{descripcion(fila)}</title>
              <rect
                x={c.x}
                y={c.y}
                width={c.ancho}
                height={c.alto}
                rx={3}
                style={{
                  fill: colorCelda(intensidadDe(fila, periodo, modo)),
                  transition: "fill 250ms",
                }}
              />
              {grande && (
                <text textAnchor="middle" className="fill-text tabular-nums">
                  <tspan x={cx} y={cy + (amplia ? -10 : -2)} className="text-[13px] font-semibold">
                    {fila.ticker}
                  </tspan>
                  <tspan x={cx} y={cy + (amplia ? 6 : 13)} className="text-[12px]">
                    {etiquetaValor(fila, modo, amplia)}
                  </tspan>
                  {amplia && (
                    <tspan x={cx} y={cy + 22} className="fill-text-muted text-[11px]">
                      {fila.nombreCorto}
                    </tspan>
                  )}
                </text>
              )}
            </g>
          );
        })}
      </svg>

      <div className="flex flex-col gap-4 md:hidden">
        {sectores.map((sector) => (
          <div key={sector}>
            <h3 className="mb-1.5 text-xs font-semibold text-text-muted">{sector}</h3>
            <ul className="flex flex-col gap-1">
              {filas
                .filter((f) => f.sector === sector && f.capitalizacion !== null)
                .sort((a, b) => (b.capitalizacion ?? 0) - (a.capitalizacion ?? 0))
                .map((f) => (
                  <li
                    key={f.ticker}
                    className="flex items-center justify-between gap-3 rounded-md px-2.5 py-1.5 text-sm"
                    style={{ background: colorCelda(intensidadDe(f, periodo, modo)) }}
                  >
                    <span className="min-w-0 truncate">
                      <span className="font-semibold text-text">{f.ticker}</span>
                      <span className="ml-2 text-xs text-text-muted">{f.nombreCorto}</span>
                    </span>
                    <span className="shrink-0 text-text tabular-nums">
                      {etiquetaValor(f, modo, true)}
                    </span>
                  </li>
                ))}
            </ul>
          </div>
        ))}
      </div>

      <Leyenda periodo={periodo} modo={modo} />
      {sinTamano.length > 0 && (
        <p className="text-2xs text-text-subtle">
          Sin capitalización informada por la fuente (no aparecen en el mapa):{" "}
          {sinTamano.map((f) => f.ticker).join(", ")}.
        </p>
      )}
    </div>
  );
}
