import { analizarDolar } from "@/lib/calculos/dolar";
import { DIAS_DOLAR, obtenerHistoriaDolar, type HistoriaDolar } from "@/lib/datos/dolar";
import type { TarjetaIndicador } from "@/lib/datos/indicadores";
import {
  formatearFecha,
  formatearMomento,
  formatearPorcentaje,
  formatearPrecio,
  formatearVariacion,
} from "@/lib/format";
import { GraficoLinea } from "./GraficoLinea";

const pesos = (valor: number, decimales = 0) => formatearPrecio(valor, "CLP", decimales);

function Dato({ titulo, valor, detalle }: { titulo: string; valor: string; detalle: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-2xs text-text-subtle">{titulo}</dt>
      <dd className="text-md font-semibold text-text">{valor}</dd>
      <dd className="text-2xs text-text-muted">{detalle}</dd>
    </div>
  );
}

/** Cuánto vale un dólar en pesos, su tendencia de 90 días y qué la acompaña. Solo describe. */
export async function PanelDolar({
  dolar,
  ahora,
}: {
  dolar: TarjetaIndicador | null;
  ahora: number;
}) {
  let historia: HistoriaDolar | null = null;
  try {
    historia = await obtenerHistoriaDolar();
  } catch (error) {
    console.error("[dolar]", error instanceof Error ? error.message : error);
  }
  const mercado =
    dolar?.valor != null && dolar.fecha ? { fecha: dolar.fecha, valor: dolar.valor } : null;
  const a = historia ? analizarDolar(historia.observado, mercado) : null;

  const cifra = mercado && (
    <div>
      <p className="text-xs text-text-muted">1 dólar vale</p>
      <p className="text-4xl font-semibold tracking-tight text-text" data-testid="precio-dolar">
        {pesos(mercado.valor, 2)}
      </p>
      <p className="text-2xs text-text-subtle">
        Precio de mercado{dolar?.hora ? ` · ${formatearMomento(dolar.hora, ahora)}` : ""}
      </p>
    </div>
  );

  if (!historia || !a) {
    return (
      <div className="flex flex-col gap-3">
        {cifra}
        <p className="text-sm text-text-muted">
          El SII no entregó el historial del dólar. Se vuelve a intentar en unos minutos.
        </p>
      </div>
    );
  }

  const ultimoObservado = historia.observado.at(-1)!;
  const direccion = a.variacion >= 0 ? "subió" : "bajó";
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <div className="flex flex-col gap-4 lg:col-span-4">
        {cifra}
        <p className="text-sm text-text">
          En {DIAS_DOLAR} días {direccion}{" "}
          <strong>{formatearPorcentaje(Math.abs(a.variacion), 1)}</strong>: de{" "}
          {pesos(a.serie[0]!.valor)} a {pesos(a.serie.at(-1)!.valor)}. Hoy está{" "}
          {formatearPorcentaje(Math.abs(a.sobrePromedio), 1)}{" "}
          {a.sobrePromedio >= 0 ? "sobre" : "bajo"} su promedio del periodo.
        </p>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
          <Dato
            titulo="Más alto"
            valor={pesos(a.maximo.valor)}
            detalle={formatearFecha(a.maximo.fecha)}
          />
          <Dato
            titulo="Más bajo"
            valor={pesos(a.minimo.valor)}
            detalle={formatearFecha(a.minimo.fecha)}
          />
          <Dato titulo="Promedio" valor={pesos(a.promedio)} detalle={`${DIAS_DOLAR} días`} />
          <Dato
            titulo="En un día normal"
            valor={`± ${pesos(a.movimientoTipico)}`}
            detalle="sube o baja"
          />
        </dl>
        {historia.cobre !== null && historia.dolarGlobal !== null && (
          <p className="border-t border-border pt-3 text-xs text-text-muted">
            <strong className="font-medium text-text">Qué lo acompaña:</strong> en el mismo periodo
            el cobre varió {formatearVariacion(historia.cobre, 1)} y el dólar global (DXY){" "}
            {formatearVariacion(historia.dolarGlobal, 1)}. En Chile el dólar suele subir cuando baja
            el cobre o cuando se fortalece en el mundo.
          </p>
        )}
      </div>
      <div className="flex min-w-0 flex-col gap-3 lg:col-span-8">
        <GraficoLinea
          puntos={a.serie}
          moneda="CLP"
          etiqueta={`Dólar en pesos chilenos, últimos ${DIAS_DOLAR} días`}
          notaUltimo={a.terminaEnMercado ? "precio de mercado" : undefined}
        />
        <p className="text-2xs text-text-subtle">
          Dólar observado oficial, publicado por el SII hasta el{" "}
          {formatearFecha(ultimoObservado.fecha)}.
          {a.terminaEnMercado && " El último punto es el precio de mercado de Yahoo Finance."}
        </p>
        <details className="text-xs text-text-muted">
          <summary className="cursor-pointer py-1">Ver los valores día a día</summary>
          <table className="mt-2 w-full max-w-xs tabular-nums">
            <thead className="text-left text-2xs text-text-subtle">
              <tr>
                <th className="font-medium">Fecha</th>
                <th className="text-right font-medium">Pesos por dólar</th>
              </tr>
            </thead>
            <tbody>
              {[...historia.observado].reverse().map((p) => (
                <tr key={p.fecha} className="border-t border-border">
                  <td className="py-1">{formatearFecha(p.fecha)}</td>
                  <td className="py-1 text-right text-text">{pesos(p.valor, 2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      </div>
    </div>
  );
}
