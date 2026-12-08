import { describirInversion, type PerfilDeuda, type Tramo } from "@/lib/calculos/deuda";
import type { InversionFondo, TotalPorTipo } from "@/lib/calculos/fondos";
import type { GrupoInstrumento } from "@/lib/providers/cmf-fondos";
import { formatearNumero } from "@/lib/format";
import { cn } from "@/lib/utils";

export const NOMBRE_GRUPO: Record<GrupoInstrumento, string> = {
  acciones: "Acciones",
  bonos: "Bonos",
  depositos: "Depósitos a plazo",
  fondos: "Otros fondos y ETF",
  otros: "Otros",
};

const COLOR_GRUPO: Record<GrupoInstrumento, string> = {
  acciones: "var(--mezcla-acciones)",
  bonos: "var(--mezcla-bonos)",
  depositos: "var(--mezcla-depositos)",
  fondos: "var(--mezcla-fondos)",
  otros: "var(--mezcla-otros)",
};

const GRUPOS = Object.keys(NOMBRE_GRUPO) as GrupoInstrumento[];

/** Nombres de los países que más aparecen; el resto se muestra con su código ISO. */
const PAISES: Record<string, string> = {
  CL: "Chile",
  US: "Estados Unidos",
  IE: "Irlanda",
  LU: "Luxemburgo",
  BR: "Brasil",
  MX: "México",
  PE: "Perú",
  CO: "Colombia",
  GB: "Reino Unido",
  FR: "Francia",
  DE: "Alemania",
  JP: "Japón",
  CA: "Canadá",
  KY: "Islas Caimán",
  NL: "Países Bajos",
  CH: "Suiza",
  ES: "España",
  PA: "Panamá",
  UY: "Uruguay",
  AR: "Argentina",
};

const pct = (v: number) => `${formatearNumero(v, 1, 1)}%`;

/** Barra delgada con la mezcla del fondo (para las tarjetas de la galería). */
export function BarraMezcla({
  totalPorTipo,
  className,
}: {
  totalPorTipo: TotalPorTipo;
  className?: string;
}) {
  return (
    <div
      aria-hidden="true"
      className={cn("flex h-2.5 overflow-hidden rounded-full bg-surface-2", className)}
    >
      {GRUPOS.map((g) =>
        totalPorTipo[g] > 0 ? (
          <span
            key={g}
            className="block h-full"
            style={{ width: `${Math.min(100, totalPorTipo[g])}%`, background: COLOR_GRUPO[g] }}
          />
        ) : null,
      )}
    </div>
  );
}

/** Las filas comparten columnas: así todas las barras de una lista parten a la misma altura. */
const LISTA_BARRAS = "grid grid-cols-[auto_minmax(0,1fr)_auto] gap-x-3 gap-y-2";

function FilaBarra({
  nombre,
  valor,
  ancho,
  color,
}: {
  nombre: string;
  valor: number;
  ancho: number;
  color: string;
}) {
  return (
    <li className="col-span-3 grid grid-cols-subgrid items-center text-sm">
      <span className="flex items-center gap-2 text-text">
        <span aria-hidden="true" className="size-2.5 rounded-sm" style={{ background: color }} />
        {nombre}
      </span>
      <span aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-surface-2">
        <span
          className="block h-full rounded-full"
          style={{ width: `${ancho}%`, background: color }}
        />
      </span>
      <span className="text-right text-text tabular-nums">{pct(valor)}</span>
    </li>
  );
}

/** En qué tipo de instrumento está el fondo, con lo que la cartera no detalla. */
export function MezclaPorTipo({ totalPorTipo }: { totalPorTipo: TotalPorTipo }) {
  const informado = GRUPOS.reduce((s, g) => s + totalPorTipo[g], 0);
  const resto = 100 - informado;
  return (
    <div className="flex flex-col gap-3">
      <BarraMezcla totalPorTipo={totalPorTipo} className="h-3.5" />
      <ul className={LISTA_BARRAS}>
        {GRUPOS.filter((g) => totalPorTipo[g] >= 0.05).map((g) => (
          <FilaBarra
            key={g}
            nombre={NOMBRE_GRUPO[g]}
            valor={totalPorTipo[g]}
            ancho={Math.min(100, totalPorTipo[g])}
            color={COLOR_GRUPO[g]}
          />
        ))}
      </ul>
      {resto >= 0.5 && (
        <p className="text-xs text-text-subtle">
          El {pct(resto)} restante es caja u otros activos que la cartera no detalla.
        </p>
      )}
    </div>
  );
}

/** País del emisor de cada inversión. */
export function PorPais({ paises }: { paises: readonly { pais: string; porcentaje: number }[] }) {
  const max = Math.max(...paises.map((p) => p.porcentaje), 1);
  return (
    <div className="flex flex-col gap-3">
      <ul className={LISTA_BARRAS}>
        {paises.slice(0, 6).map((p) => (
          <FilaBarra
            key={p.pais}
            nombre={PAISES[p.pais] ?? p.pais}
            valor={p.porcentaje}
            ancho={(p.porcentaje / max) * 100}
            color="var(--mezcla-bonos)"
          />
        ))}
      </ul>
      <p className="text-xs text-text-subtle">
        Es el país de quien emite cada instrumento: un ETF de Irlanda que invierte en Asia cuenta
        como Irlanda.
      </p>
    </div>
  );
}

function GrupoDeuda({ titulo, tramos }: { titulo: string; tramos: readonly Tramo[] }) {
  if (tramos.length === 0) return null;
  const max = Math.max(...tramos.map((t) => t.porcentaje), 1);
  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-sm font-medium text-text-muted">{titulo}</h3>
      <ul className={LISTA_BARRAS}>
        {tramos.map((t) => (
          <FilaBarra
            key={t.id}
            nombre={t.nombre}
            valor={t.porcentaje}
            ancho={(t.porcentaje / max) * 100}
            color="var(--mezcla-bonos)"
          />
        ))}
      </ul>
    </div>
  );
}

/** Quién emite la deuda del fondo, cuándo vence, en qué moneda y con qué clasificación. */
export function DeudaDelFondo({ perfil }: { perfil: PerfilDeuda }) {
  return (
    <div className="flex flex-col gap-5">
      <p className="text-md text-text-muted">
        El{" "}
        <strong className="font-semibold text-text tabular-nums">
          {formatearNumero(perfil.total, 1)}%
        </strong>{" "}
        del fondo está en bonos y depósitos.
        {perfil.plazoPromedio !== null && (
          <>
            {" "}
            Su deuda en Chile vence, en promedio, en{" "}
            <strong className="font-semibold text-text tabular-nums">
              {perfil.plazoPromedio < 1
                ? `${formatearNumero(perfil.plazoPromedio * 12, 0)} meses`
                : `${formatearNumero(perfil.plazoPromedio, 1)} años`}
            </strong>
            : mientras más largo el plazo, más se mueve su valor cuando cambian las tasas.
          </>
        )}
      </p>
      <div className="grid grid-cols-1 gap-x-10 gap-y-5 md:grid-cols-2">
        <GrupoDeuda titulo="Quién emite" tramos={perfil.emisor} />
        <GrupoDeuda titulo="Cuándo vence" tramos={perfil.plazo} />
        <GrupoDeuda titulo="En qué moneda" tramos={perfil.moneda} />
        <GrupoDeuda titulo="Clasificación de riesgo" tramos={perfil.clasificacion} />
      </div>
      <p className="text-xs text-text-subtle">
        Porcentajes sobre su deuda, a la fecha de la cartera. En UF, el valor se reajusta con la
        inflación. AAA es la clasificación más alta de largo plazo y N-1, la más alta de corto
        plazo; los bonos del Estado y del Banco Central no se clasifican. Plazo, moneda y
        clasificación solo se informan para la deuda emitida en Chile.
      </p>
    </div>
  );
}

/** Las inversiones más grandes del fondo, de cualquier tipo. */
export function PrincipalesInversiones({
  inversiones,
  maximo = 10,
}: {
  inversiones: readonly InversionFondo[];
  maximo?: number;
}) {
  return (
    <ol className="grid grid-cols-1 lg:auto-cols-[minmax(0,1fr)] lg:grid-flow-col lg:grid-rows-5 lg:gap-x-10">
      {inversiones.slice(0, maximo).map((i) => {
        const { titulo, detalle } = describirInversion(i);
        const lineas = i.deuda
          ? detalle
          : [NOMBRE_GRUPO[i.grupo], i.nemotecnico, PAISES[i.pais] ?? i.pais];
        return (
          <li
            key={`${i.nemotecnico}-${i.tipo}`}
            className="flex items-center justify-between gap-3 border-b border-border py-2 text-sm"
          >
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium text-text">{titulo}</span>
              <span className="block truncate text-xs text-text-muted">{lineas.join(" · ")}</span>
            </span>
            <span className="text-text tabular-nums">{formatearNumero(i.porcentaje, 2, 2)}%</span>
          </li>
        );
      })}
    </ol>
  );
}
