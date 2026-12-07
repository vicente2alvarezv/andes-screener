import { enlaceYahoo } from "@/config/enlaces";
import { calcularLayout, tamanoTexto } from "@/lib/calculos/heatmap";
import type { CeldaPeso } from "@/lib/fondos-vista";
import { cn } from "@/lib/utils";

interface Lienzo {
  ancho: number;
  alto: number;
  etiqueta: number;
  texto: [number, number];
}

/** Como el mapa del mercado: uno ancho y uno vertical para celular, casi a tamaño real. */
const LIENZOS: { ancho: Lienzo; celular: Lienzo } = {
  ancho: { ancho: 960, alto: 520, etiqueta: 18, texto: [10, 24] },
  celular: { ancho: 342, alto: 460, etiqueta: 14, texto: [8, 19] },
};

function Dibujo({
  celdas,
  lienzo,
  etiqueta,
  className,
}: {
  celdas: readonly CeldaPeso[];
  lienzo: Lienzo;
  etiqueta: string;
  className: string;
}) {
  const porTicker = new Map(celdas.map((c) => [c.ticker, c]));
  const layout = calcularLayout(
    celdas.map((c) => ({ id: c.ticker, grupo: c.grupo, peso: c.peso })),
    lienzo.ancho,
    lienzo.alto,
    lienzo.etiqueta,
  );
  const letraGrupo = lienzo.etiqueta - 5;
  const [minimo, maximo] = lienzo.texto;
  return (
    <svg
      viewBox={`0 0 ${lienzo.ancho} ${lienzo.alto}`}
      role="group"
      aria-label={etiqueta}
      className={cn("h-auto w-full", className)}
    >
      {layout.grupos.map((g) => {
        const caben = Math.floor((g.ancho - 6) / (letraGrupo * 0.58));
        return (
          <text
            key={g.nombre}
            x={g.x + 3}
            y={g.y + lienzo.etiqueta - 5}
            fontSize={letraGrupo}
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
        const celda = porTicker.get(c.id)!;
        const texto = tamanoTexto(c, celda.ticker, celda.etiqueta, minimo, maximo);
        const cx = c.x + c.ancho / 2;
        const cy = c.y + c.alto / 2;
        const contenido = (
          <>
            <title>{celda.descripcion}</title>
            <rect
              x={c.x}
              y={c.y}
              width={c.ancho}
              height={c.alto}
              rx={2}
              strokeWidth={2}
              style={{ fill: celda.color, transition: "fill 250ms" }}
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
                  {celda.ticker}
                </tspan>
                {texto.conValor && (
                  <tspan x={cx} y={cy + texto.tamano * 0.95} fontSize={texto.tamano * 0.8}>
                    {celda.etiqueta}
                  </tspan>
                )}
              </text>
            )}
          </>
        );
        return celda.simbolo ? (
          <a
            key={c.id}
            href={enlaceYahoo(celda.simbolo)}
            target="_blank"
            rel="noopener noreferrer"
            data-accion={celda.ticker}
            aria-label={celda.descripcion}
            className="cursor-pointer outline-none hover:opacity-85 [&:focus-visible>rect]:stroke-text"
          >
            {contenido}
          </a>
        ) : (
          <g key={c.id} aria-label={celda.descripcion} role="img">
            {contenido}
          </g>
        );
      })}
    </svg>
  );
}

/** Mapa de las acciones de un fondo: tamaño = % del fondo, agrupado por sector. */
export function MapaPesos({
  celdas,
  etiqueta,
}: {
  celdas: readonly CeldaPeso[];
  etiqueta: string;
}) {
  return (
    <>
      <Dibujo
        celdas={celdas}
        lienzo={LIENZOS.ancho}
        etiqueta={etiqueta}
        className="hidden md:block"
      />
      <div className="-mx-2.5 md:hidden">
        <Dibujo celdas={celdas} lienzo={LIENZOS.celular} etiqueta={etiqueta} className="block" />
      </div>
    </>
  );
}

/** Mapa sin textos para las tarjetas de la galería. */
export function MiniMapa({
  celdas,
}: {
  celdas: readonly Pick<CeldaPeso, "ticker" | "grupo" | "peso" | "color">[];
}) {
  const layout = calcularLayout(
    celdas.map((c) => ({ id: c.ticker, grupo: c.grupo, peso: c.peso })),
    300,
    132,
    0,
  );
  const color = new Map(celdas.map((c) => [c.ticker, c.color]));
  return (
    <svg viewBox="0 0 300 132" aria-hidden="true" className="block h-auto w-full">
      {layout.celdas.map((c) => (
        <rect
          key={c.id}
          x={c.x}
          y={c.y}
          width={c.ancho}
          height={c.alto}
          rx={1.5}
          style={{ fill: color.get(c.id) }}
        />
      ))}
    </svg>
  );
}
