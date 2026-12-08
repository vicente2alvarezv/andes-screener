"use client";

import { Search, X } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useDeferredValue, useMemo, useState } from "react";
import { MAX_TARJETAS } from "@/config/fondos";
import { CATEGORIAS_FONDO, type CategoriaFondo, type TotalPorTipo } from "@/lib/calculos/fondos";
import type { CeldaPeso } from "@/lib/fondos-vista";
import type { PeriodoRentabilidad } from "@/lib/providers/aafm";
import { formatearNumero } from "@/lib/format";
import { Variacion } from "@/components/mercado/Variacion";
import { Chips } from "./Chips";
import { MiniMapa } from "./MapaPesos";
import { BarraMezcla, NOMBRE_GRUPO } from "./MezclaFondo";

export interface TarjetaFondo {
  run: string;
  nombre: string;
  administradora: string | null;
  categoria: CategoriaFondo;
  /** % en acciones chilenas. */
  acciones: number;
  totalPorTipo: TotalPorTipo;
  /** Mapa en miniatura; `null` si el fondo casi no tiene acciones chilenas. */
  celdas: Pick<CeldaPeso, "ticker" | "grupo" | "peso" | "color">[] | null;
  variacionHoy: number | null;
  /** "Cartera de octubre" si su administradora aún no informa el último mes. */
  aviso: string | null;
  /** Rentabilidad real del fondo (AAFM, D49); `null` si no hay. */
  rentabilidad: Record<PeriodoRentabilidad, number | null> | null;
  /** Fondo vigente sin ninguna cartera informada en los últimos meses: se puede buscar, no abrir. */
  sinCartera?: boolean;
}

type Filtro = CategoriaFondo | "todos";

const sinTildes = (texto: string) => texto.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

function esFiltro(valor: string | null): valor is Filtro {
  return valor === "todos" || CATEGORIAS_FONDO.some((c) => c.id === valor);
}

/** El grupo más grande del fondo, para las tarjetas sin mapa: "72% bonos". */
function principal(t: TarjetaFondo): string {
  const [grupo, valor] = Object.entries(t.totalPorTipo).sort((a, b) => b[1] - a[1])[0]!;
  return `${formatearNumero(valor, 0)}% ${NOMBRE_GRUPO[grupo as keyof TotalPorTipo].toLowerCase()}`;
}

/** La rentabilidad más larga que tenga el fondo, para su tarjeta: 1 año, o 6 o 3 meses si es nuevo. */
function rentaPrincipal(t: TarjetaFondo): { valor: number; frase: string } | null {
  const r = t.rentabilidad;
  if (!r) return null;
  if (r.unAño !== null) return { valor: r.unAño, frase: "en 1 año" };
  if (r.seisMeses !== null) return { valor: r.seisMeses, frase: "en 6 meses" };
  if (r.tresMeses !== null) return { valor: r.tresMeses, frase: "en 3 meses" };
  return null;
}

/** Para los fondos sin acciones chilenas: su rentabilidad real en vez del mapa. */
function CabeceraRenta({ t }: { t: TarjetaFondo }) {
  const renta = rentaPrincipal(t);
  const secundarias = [
    { frase: "6 meses", valor: t.rentabilidad?.seisMeses ?? null },
    { frase: "este mes", valor: t.rentabilidad?.mes ?? null },
  ].filter((s) => s.valor !== null && renta?.frase !== `en ${s.frase}`);
  return (
    <div className="flex aspect-[300/132] flex-col justify-between gap-2 rounded-md bg-surface-2 p-3">
      {renta ? (
        <div className="flex flex-col gap-0.5">
          <span className="text-2xs tracking-wide text-text-subtle uppercase">
            Rentó {renta.frase}
          </span>
          <Variacion valor={renta.valor / 100} className="text-3xl font-semibold" />
          {secundarias.length > 0 && (
            <span className="text-xs text-text-muted">
              {secundarias.map((s, i) => (
                <span key={s.frase}>
                  {i > 0 && " · "}
                  {s.frase} <Variacion valor={s.valor! / 100} />
                </span>
              ))}
            </span>
          )}
        </div>
      ) : (
        <span className="text-xs text-text-muted">Sin acciones chilenas para el mapa</span>
      )}
      <BarraMezcla totalPorTipo={t.totalPorTipo} />
    </div>
  );
}

function TarjetaSinCartera({ t }: { t: TarjetaFondo }) {
  return (
    <li className="flex h-full flex-col gap-2.5 rounded-lg border border-dashed border-border bg-surface p-3">
      <div className="flex aspect-[300/132] items-center justify-center rounded-md bg-surface-2 p-3 text-center text-xs text-text-muted">
        Aún no informa su cartera a la CMF
      </div>
      <span className="line-clamp-2 text-md leading-snug font-semibold text-text">{t.nombre}</span>
      <span className="mt-auto truncate text-sm text-text-muted">{t.administradora ?? "—"}</span>
    </li>
  );
}

function Tarjeta({ t }: { t: TarjetaFondo }) {
  if (t.sinCartera) return <TarjetaSinCartera t={t} />;
  const renta = rentaPrincipal(t);
  return (
    <li>
      <Link
        href={`/fondos/${t.run}`}
        className="flex h-full flex-col gap-2.5 rounded-lg border border-border bg-surface p-3 transition-colors duration-150 hover:border-border-strong focus-visible:outline-2"
      >
        {t.celdas ? (
          <div className="overflow-hidden rounded-md bg-surface-2">
            <MiniMapa celdas={t.celdas} />
          </div>
        ) : (
          <CabeceraRenta t={t} />
        )}
        <span className="line-clamp-2 text-md leading-snug font-semibold text-text">
          {t.nombre}
        </span>
        {t.celdas && renta && (
          <span className="text-xs text-text-muted">
            El fondo rentó <Variacion valor={renta.valor / 100} className="font-medium" />{" "}
            {renta.frase}
          </span>
        )}
        {t.aviso && <span className="text-xs text-text-subtle">{t.aviso}</span>}
        <span className="mt-auto flex items-end justify-between gap-3 text-sm">
          <span className="min-w-0 truncate text-text-muted">{t.administradora ?? "—"}</span>
          {t.variacionHoy !== null ? (
            <Variacion valor={t.variacionHoy} className="font-semibold" />
          ) : (
            <span className="shrink-0 text-text-muted tabular-nums">{principal(t)}</span>
          )}
        </span>
      </Link>
    </li>
  );
}

/** Galería de fondos: buscador, grupos y tarjetas con mapa. Lee y escribe `?q=` y `?tipo=`. */
export function GaleriaFondos({ tarjetas }: { tarjetas: readonly TarjetaFondo[] }) {
  const params = useSearchParams();
  const [consulta, setConsulta] = useState(params.get("q") ?? "");
  const tipoInicial = params.get("tipo");
  const [filtro, setFiltro] = useState<Filtro>(
    esFiltro(tipoInicial) ? tipoInicial : "acciones-chile",
  );
  const diferida = useDeferredValue(consulta);

  // La vista queda en la URL para volver a ella con "atrás" o compartirla.
  const recordar = (q: string, tipo: Filtro) => {
    const siguiente = new URLSearchParams();
    if (q) siguiente.set("q", q);
    if (tipo !== "acciones-chile") siguiente.set("tipo", tipo);
    const query = siguiente.toString();
    window.history.replaceState(null, "", query ? `?${query}` : window.location.pathname);
  };

  const conteos = useMemo(() => {
    const c = new Map<Filtro, number>([["todos", tarjetas.length]]);
    for (const t of tarjetas) if (!t.sinCartera) c.set(t.categoria, (c.get(t.categoria) ?? 0) + 1);
    return c;
  }, [tarjetas]);

  const texto = sinTildes(diferida.trim());
  const visibles = useMemo(() => {
    if (texto) {
      const palabras = texto.split(/\s+/);
      return tarjetas.filter((t) => {
        const donde = sinTildes(`${t.nombre} ${t.administradora ?? ""} ${t.run}`);
        return palabras.every((p) => donde.includes(p));
      });
    }
    const delGrupo =
      filtro === "todos"
        ? [...tarjetas]
        : tarjetas.filter((t) => !t.sinCartera && t.categoria === filtro);
    return filtro === "acciones-chile"
      ? delGrupo.sort((a, b) => b.acciones - a.acciones)
      : delGrupo;
  }, [tarjetas, texto, filtro]);

  return (
    <div className="flex flex-col gap-4">
      <section
        aria-labelledby="titulo-buscador"
        className="flex scroll-mt-24 flex-col gap-3 rounded-xl border border-primary/40 p-4 md:p-5"
        style={{
          background:
            "linear-gradient(160deg, color-mix(in oklab, var(--primary) 12%, var(--surface)), var(--surface))",
        }}
      >
        <div className="flex flex-col gap-0.5">
          <h2 id="titulo-buscador" className="text-xl font-semibold text-text">
            Busca tu fondo
          </h2>
          <p className="text-sm text-text-muted">
            Escribe el nombre del fondo o de su administradora: están los{" "}
            {conteos.get("todos") ?? 0} fondos vigentes.
          </p>
        </div>
        <div className="relative">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-primary"
          />
          <input
            id="buscar-fondo"
            type="search"
            value={consulta}
            onChange={(e) => {
              setConsulta(e.target.value);
              recordar(e.target.value, filtro);
            }}
            placeholder="Ej.: Security Gold, BCI, Banchile…"
            aria-label="Buscar fondo mutuo"
            autoComplete="off"
            className="h-14 w-full rounded-lg border-2 border-primary/60 bg-bg pr-12 pl-12 text-[17px] text-text placeholder:text-text-subtle focus-visible:border-primary focus-visible:ring-4 focus-visible:ring-primary/30 focus-visible:outline-none [&::-webkit-search-cancel-button]:appearance-none"
          />
          {consulta && (
            <button
              type="button"
              onClick={() => {
                setConsulta("");
                recordar("", filtro);
              }}
              aria-label="Borrar búsqueda"
              className="absolute top-1/2 right-2 grid size-10 -translate-y-1/2 place-items-center rounded-md text-text-muted hover:bg-surface-2"
            >
              <X aria-hidden="true" className="size-4" />
            </button>
          )}
        </div>
      </section>

      {texto ? (
        <p role="status" className="text-sm text-text-muted">
          {visibles.length === 0
            ? "Ningún fondo calza con la búsqueda."
            : `${visibles.length} ${visibles.length === 1 ? "fondo" : "fondos"} entre los ${tarjetas.length}`}
          {visibles.length > MAX_TARJETAS && `: se muestran los primeros ${MAX_TARJETAS}`}
        </p>
      ) : (
        <Chips
          etiqueta="Tipo de fondo"
          opciones={[...CATEGORIAS_FONDO, { id: "todos" as const, nombre: "Todos" }].map((c) => ({
            ...c,
            extra: conteos.get(c.id) ?? 0,
          }))}
          activo={filtro}
          onElegir={(id) => {
            setFiltro(id);
            recordar(consulta, id);
          }}
        />
      )}

      <ul
        aria-label="Fondos"
        className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
      >
        {visibles.slice(0, MAX_TARJETAS).map((t) => (
          <Tarjeta key={t.run} t={t} />
        ))}
      </ul>
      {!texto && visibles.length > MAX_TARJETAS && (
        <p className="text-sm text-text-muted">
          Se muestran {MAX_TARJETAS} de {visibles.length}. Usa el buscador para encontrar el resto.
        </p>
      )}
    </div>
  );
}
