import { CONFIG_SORPRESA } from "@/config/sorpresa";
import type { FilaVariacion } from "@/lib/datos/filas";
import { formatearMontoAbreviado, formatearNumero, formatearSigma } from "@/lib/format";
import type { MonedaNativa } from "@/types/mercado";
import { EnlaceAccion } from "./EnlaceAccion";
import { Variacion } from "./Variacion";

function Lista({
  titulo,
  filas,
  valor,
  vacio,
}: {
  titulo: string;
  filas: readonly FilaVariacion[];
  valor: (f: FilaVariacion) => React.ReactNode;
  vacio: string;
}) {
  return (
    <div>
      <h3 className="mb-1.5 text-xs font-semibold text-text-muted">{titulo}</h3>
      {filas.length === 0 ? (
        <p className="text-xs text-text-subtle">{vacio}</p>
      ) : (
        <ol className="flex flex-col">
          {filas.map((f) => (
            <li
              key={f.ticker}
              className="flex items-center justify-between gap-3 border-b border-border py-1.5 text-sm last:border-b-0"
            >
              <EnlaceAccion
                ticker={f.ticker}
                simbolo={f.simbolo}
                className="min-w-0 flex-1 truncate"
              >
                <span className="font-semibold text-text">{f.ticker}</span>
                <span className="ml-2 text-xs text-text-muted">{f.nombreCorto}</span>
              </EnlaceAccion>
              <span className="shrink-0 text-right">{valor(f)}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

/** Mayores alzas, caídas, más transadas y "lo inusual" (idea 1) del periodo elegido. */
export function Rankings({
  filas,
  moneda,
  esUnDia,
}: {
  filas: readonly FilaVariacion[];
  moneda: MonedaNativa;
  esUnDia: boolean;
}) {
  const conVariacion = filas.filter((f) => f.variacion !== null);
  const porVariacion = [...conVariacion].sort((a, b) => b.variacion! - a.variacion!);
  const alzas = porVariacion.filter((f) => f.variacion! > 0).slice(0, 5);
  const caidas = porVariacion
    .filter((f) => f.variacion! < 0)
    .reverse()
    .slice(0, 5);
  const transadas = filas
    .filter((f) => f.montoTransado !== null && f.montoTransado > 0)
    .sort((a, b) => b.montoTransado! - a.montoTransado!)
    .slice(0, 5);
  const { zMinimo, volumenRelativoMinimo, maximo } = CONFIG_SORPRESA.listaInusual;
  const inusuales = filas
    .filter(
      (f) =>
        (f.sorpresa !== null && Math.abs(f.sorpresa) >= zMinimo) ||
        (f.volumenRelativo !== null && f.volumenRelativo >= volumenRelativoMinimo),
    )
    .sort((a, b) => Math.abs(b.sorpresa ?? 0) - Math.abs(a.sorpresa ?? 0))
    .slice(0, maximo);

  const variacion = (f: FilaVariacion) => (
    <Variacion valor={f.variacion} aproximada={f.aproximada} />
  );

  return (
    <div className="grid grid-cols-1 gap-x-8 gap-y-5 sm:grid-cols-2 xl:grid-cols-4">
      <Lista titulo="Mayores alzas" filas={alzas} valor={variacion} vacio="Ninguna acción subió." />
      <Lista
        titulo="Mayores caídas"
        filas={caidas}
        valor={variacion}
        vacio="Ninguna acción bajó."
      />
      <Lista
        titulo="Más transadas (monto)"
        filas={transadas}
        valor={(f) => (
          <span className="text-text tabular-nums">
            {formatearMontoAbreviado(f.montoTransado!, moneda)}
          </span>
        )}
        vacio="Sin datos de volumen."
      />
      <Lista
        titulo={esUnDia ? "Lo inusual de hoy" : "Lo inusual del periodo"}
        filas={inusuales}
        valor={(f) => (
          <span className="text-xs text-text-muted tabular-nums">
            {f.sorpresa !== null && <span className="mr-2">{formatearSigma(f.sorpresa)}</span>}
            {f.volumenRelativo !== null && `vol. ${formatearNumero(f.volumenRelativo, 1, 1)}×`}
          </span>
        )}
        vacio={
          esUnDia
            ? "Hoy no hay movimientos fuera de lo común."
            : "No hay movimientos fuera de lo común en el periodo."
        }
      />
    </div>
  );
}
