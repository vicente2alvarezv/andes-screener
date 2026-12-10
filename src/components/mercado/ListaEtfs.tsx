import { CATEGORIAS_ETF } from "@/config/etfs-usa";
import type { FilaVariacion } from "@/lib/datos/filas";
import type { MonedaNativa } from "@/types/mercado";
import { EnlaceAccion } from "./EnlaceAccion";
import { PrecioVivo, VariacionViva } from "./PreciosEnVivo";
import { Sparkline } from "./Sparkline";

/** Ancla de cada grupo, para los atajos de arriba ("ETF apalancado" → `etf-apalancado`). */
const ancla = (categoria: string) =>
  categoria.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, "-");

/** Nombre del grupo sin el "ETF" de adelante: "ETF apalancado" → "Apalancados". */
const TITULO: Record<string, string> = {
  "ETF índice": "Índices",
  "ETF sectorial": "Sectores y temas",
  "ETF dividendos": "Dividendos e ingreso",
  "ETF bonos": "Bonos",
  "ETF materias primas": "Materias primas",
  "ETF cripto": "Cripto",
  "ETF país": "Países",
  "ETF apalancado": "Apalancados",
  "ETF inverso": "Inversos",
};

/**
 * ETF de EE.UU. agrupados por tipo (D57). Van aparte de la tabla de acciones: no tienen
 * capitalización ni P/U de una empresa, y en el mapa de calor y los rankings se mezclarían con
 * ellas. Cada fila abre su ficha, con el botón para llevarlo a Cumbre.
 */
export function ListaEtfs({
  filas,
  moneda,
}: {
  filas: readonly FilaVariacion[];
  moneda: MonedaNativa;
}) {
  const grupos = CATEGORIAS_ETF.map((categoria) => ({
    categoria,
    filas: filas.filter((f) => f.sector === categoria),
  })).filter((g) => g.filas.length > 0);
  return (
    <div className="flex flex-col gap-4">
      <nav aria-label="Ir a un tipo de ETF" className="-mx-1 overflow-x-auto px-1 pb-1">
        <div className="flex gap-1.5 sm:flex-wrap">
          {grupos.map((g) => (
            <a
              key={g.categoria}
              href={`#${ancla(g.categoria)}`}
              className="flex h-9 shrink-0 items-center rounded-full border border-border px-3 text-xs text-text-muted transition-colors hover:bg-surface-2 hover:text-text"
            >
              {TITULO[g.categoria] ?? g.categoria}
              <span className="ml-1.5 text-text-subtle tabular-nums">{g.filas.length}</span>
            </a>
          ))}
        </div>
      </nav>
      {grupos.map((g) => (
        <section
          key={g.categoria}
          id={ancla(g.categoria)}
          aria-labelledby={`${ancla(g.categoria)}-titulo`}
          className="scroll-mt-24"
        >
          <h3
            id={`${ancla(g.categoria)}-titulo`}
            className="mb-1 text-xs font-semibold tracking-wide text-text-muted uppercase"
          >
            {TITULO[g.categoria] ?? g.categoria}
          </h3>
          <ul className="divide-y divide-border rounded-lg border border-border">
            {g.filas.map((f) => (
              <li
                key={f.ticker}
                className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-4 px-3 py-2.5 md:grid-cols-[minmax(0,1fr)_auto_auto_auto]"
              >
                <EnlaceAccion ticker={f.ticker} simbolo={f.simbolo} className="min-w-0">
                  {/* En celular: ticker y nombre en dos líneas; la frase completa está en la ficha. */}
                  <span className="flex flex-col sm:flex-row sm:items-baseline sm:gap-2">
                    <span className="font-semibold text-text">{f.ticker}</span>
                    <span className="truncate text-xs text-text-muted">{f.nombreCorto}</span>
                  </span>
                  {f.descripcion && (
                    <span className="mt-0.5 hidden text-2xs text-text-subtle sm:line-clamp-1">
                      {f.descripcion}
                    </span>
                  )}
                </EnlaceAccion>
                <span className="hidden md:block">
                  {f.trayectoria && <Sparkline valores={f.trayectoria} ancho={72} alto={22} />}
                </span>
                <span className="text-right font-mono text-xs text-text tabular-nums">
                  <PrecioVivo
                    simbolo={f.simbolo}
                    precio={f.precio}
                    hora={f.horaPrecio}
                    moneda={moneda}
                  />
                </span>
                <span className="w-16 text-right font-mono text-xs">
                  <VariacionViva
                    simbolo={f.simbolo}
                    precio={f.precio}
                    hora={f.horaPrecio}
                    valor={f.variacion}
                    aproximada={f.aproximada}
                    motivo={f.motivo}
                  />
                </span>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <p className="text-2xs text-text-subtle">
        Precios en dólares, de Yahoo Finance. Un ETF es un fondo que se compra y vende como una
        acción. Los apalancados e inversos buscan un múltiplo del movimiento de cada día: en varios
        días seguidos pueden alejarse de ese múltiplo. No es una recomendación de inversión.
      </p>
    </div>
  );
}
