"use client";

import { useEffect, useMemo, useState } from "react";
import { Panel } from "@/components/mercado/Panel";
import {
  analizarInversiones,
  type AnalisisInversiones,
  type Mezcla,
  type RetornosSemanales,
} from "@/lib/calculos/analisis-inversiones";
import { topePorAccion } from "@/lib/calculos/cartera";
import { formatearFecha, formatearNumero, formatearPorcentaje } from "@/lib/format";
import type { Inversion } from "@/lib/inversiones";
import type { AccionInversion } from "./MisInversiones";

const pct = (v: number) => formatearPorcentaje(v, 0);

/** Retornos de todas las acciones: se piden una vez por visita. */
function useRetornos() {
  const [datos, setDatos] = useState<RetornosSemanales | "cargando" | "error">("cargando");
  const [intento, setIntento] = useState(0);
  useEffect(() => {
    const control = new AbortController();
    fetch("/api/retornos", { signal: control.signal })
      .then(async (r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        setDatos((await r.json()) as RetornosSemanales);
      })
      .catch(() => {
        if (!control.signal.aborted) setDatos("error");
      });
    return () => control.abort();
  }, [intento]);
  const reintentar = () => {
    setDatos("cargando");
    setIntento((n) => n + 1);
  };
  return { datos, reintentar };
}

interface Barra {
  nombre: string;
  detalle: string;
  volatilidad: number;
  propio: number;
}

function Barras({ barras }: { barras: readonly Barra[] }) {
  const maximo = Math.max(...barras.map((b) => b.volatilidad));
  return (
    <div className="flex flex-col gap-4">
      <ul className="flex flex-col gap-4">
        {barras.map((b) => (
          <li key={b.nombre}>
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-md font-medium text-text">{b.nombre}</span>
              <span className="text-md font-semibold text-text tabular-nums">
                {pct(b.volatilidad)}
              </span>
            </div>
            <div
              aria-hidden="true"
              className="mt-1.5 flex h-3 gap-0.5"
              style={{ width: `${(b.volatilidad / maximo) * 100}%` }}
            >
              <span className="bg-neutral" style={{ flexGrow: 1 - b.propio }} />
              <span className="rounded-r-sm bg-primary" style={{ flexGrow: b.propio }} />
            </div>
            <p className="mt-1 text-xs text-text-muted">{b.detalle}</p>
          </li>
        ))}
      </ul>
      <p className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-text-muted">
        <span className="flex items-center gap-1.5">
          <span aria-hidden="true" className="size-2.5 rounded-xs bg-neutral" />
          Riesgo del mercado y el dólar: no se quita mezclando
        </span>
        <span className="flex items-center gap-1.5">
          <span aria-hidden="true" className="size-2.5 rounded-xs bg-primary" />
          Riesgo propio de las empresas: baja al mezclar
        </span>
      </p>
    </div>
  );
}

function Mezclas({
  analisis,
  nombre,
}: {
  analisis: AnalisisInversiones;
  nombre: (clave: string) => string;
}) {
  const { mezclas, porSeparado, masParecidas, acciones } = analisis;
  if (!mezclas || !porSeparado) {
    return (
      <p className="text-sm text-text-muted">
        Agrega al menos dos acciones con un año de historia para ver cuánto se compensan.
      </p>
    );
  }
  const { actual, iguales, menorRiesgo } = mezclas;
  const detalle = (m: Mezcla) =>
    `Quita el ${pct(m.quitado)} del riesgo propio. Peor semana: ${formatearPorcentaje(m.peorSemana, 1)}.`;
  return (
    <div className="grid items-start gap-x-10 gap-y-8 lg:grid-cols-2">
      <div className="flex flex-col gap-4">
        <p className="text-sm text-text-muted">
          Cuánto se movió al año cada opción, hacia arriba o hacia abajo, en pesos. Más largo es más
          riesgo.
        </p>
        <Barras
          barras={[
            {
              nombre: "Una sola acción",
              detalle: "Promedio de tener cada una por separado.",
              ...porSeparado,
            },
            ...(actual ? [{ ...actual, nombre: "Tus montos", detalle: detalle(actual) }] : []),
            { ...iguales, nombre: "Partes iguales", detalle: detalle(iguales) },
            {
              ...menorRiesgo,
              nombre: "La que menos se movió",
              detalle: detalle(menorRiesgo),
            },
          ]}
        />
      </div>
      <div className="flex flex-col gap-4">
        <table className="w-full text-sm tabular-nums">
          <caption className="mb-2 text-left text-sm text-text-muted">
            Cuánto de cada acción tiene cada mezcla
          </caption>
          <thead>
            <tr className="border-b border-border text-right text-xs text-text-muted">
              <th scope="col" className="py-2 text-left font-medium">
                Acción
              </th>
              {actual && (
                <th scope="col" className="py-2 pl-2 font-medium">
                  Tus montos
                </th>
              )}
              <th scope="col" className="py-2 pl-2 font-medium">
                Iguales
              </th>
              <th scope="col" className="py-2 pl-2 font-medium">
                Menos se movió
              </th>
            </tr>
          </thead>
          <tbody>
            {acciones.map((a, i) => (
              <tr key={a.clave} className="border-b border-border text-right last:border-b-0">
                <th scope="row" className="py-2 text-left font-medium text-text">
                  {nombre(a.clave)}
                </th>
                {actual && <td className="py-2 pl-2">{pct(actual.pesos[i]!)}</td>}
                <td className="py-2 pl-2">{pct(iguales.pesos[i]!)}</td>
                <td className="py-2 pl-2">{pct(menorRiesgo.pesos[i]!)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {masParecidas && masParecidas.correlacion >= 0.5 && (
          <p className="text-sm text-text-muted">
            {nombre(masParecidas.claves[0])} y {nombre(masParecidas.claves[1])} se mueven muy
            parecido, así que se compensan poco entre ellas.
          </p>
        )}
        <p className="text-xs text-text-subtle">
          “La que menos se movió” se elige mirando esos mismos dos años, con un máximo de{" "}
          {pct(topePorAccion(acciones.length))} por acción. No dice cuál va a rendir más ni qué te
          conviene.
        </p>
      </div>
    </div>
  );
}

/** Riesgo de la lista con el modelo de mercado (CAPM). Todo se calcula en el dispositivo. */
export function AnalisisRiesgo({
  elegidas,
}: {
  elegidas: readonly { inversion: Inversion; accion: AccionInversion }[];
}) {
  const { datos, reintentar } = useRetornos();
  const posiciones = JSON.stringify(elegidas.map((e) => e.inversion));
  const analisis = useMemo(
    () =>
      typeof datos === "string"
        ? null
        : analizarInversiones(JSON.parse(posiciones) as Inversion[], datos),
    [datos, posiciones],
  );
  const nombre = (clave: string) =>
    elegidas.find((e) => e.inversion.clave === clave)?.accion.nombreCorto ?? clave;

  if (datos === "error") {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-surface px-4 py-3">
        <p className="text-sm text-text-muted">La fuente no entregó la historia de los precios.</p>
        <button
          type="button"
          onClick={reintentar}
          className="inline-flex h-11 items-center rounded-md border border-border-strong px-4 text-sm font-medium hover:bg-surface-2"
        >
          Reintentar
        </button>
      </div>
    );
  }
  if (!analisis || typeof datos === "string") {
    return (
      <div
        aria-busy="true"
        aria-label="Calculando el riesgo"
        className="h-72 animate-pulse rounded-lg bg-surface-2"
      />
    );
  }
  return (
    <>
      {analisis.nuevas.length > 0 && (
        <p className="text-sm text-text-muted">
          {analisis.nuevas.map(nombre).join(", ")}: lleva menos de un año en la bolsa o le faltan
          precios, así que no entra al cálculo de riesgo.
        </p>
      )}
      {analisis.acciones.length > 0 && (
        <>
          <Panel titulo="¿Cuánto riesgo se quita al mezclar?">
            <Mezclas analisis={analisis} nombre={nombre} />
          </Panel>
          <Panel titulo="Cada acción frente a su mercado">
            <p className="max-w-3xl text-sm text-text-muted">
              La beta dice cuánto se suele mover una acción cuando su bolsa se mueve 1%. Lo que no
              depende de la bolsa es el riesgo propio de la empresa.
            </p>
            <ul className="mt-2 grid gap-x-10 md:grid-cols-2">
              {analisis.acciones.map((a) => (
                <li key={a.clave} className="border-b border-border py-3">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="text-md font-medium text-text">{nombre(a.clave)}</span>
                    <span className="text-sm text-text tabular-nums">
                      Beta {formatearNumero(a.beta, 2, 2)}
                    </span>
                  </div>
                  <p className="mt-0.5 text-sm text-text-muted">
                    Si su bolsa sube 1%, {a.beta < 0 ? "suele bajar" : "suele subir"}{" "}
                    {formatearNumero(Math.abs(a.beta), 1, 1)}%. El {pct(a.propio)} de su riesgo es
                    propio.
                  </p>
                </li>
              ))}
            </ul>
          </Panel>
          <p className="text-xs text-text-subtle">
            Calculado con {analisis.semanas} semanas, hasta el {formatearFecha(datos.hasta)}.
            Describe lo que ya pasó: no es una recomendación ni una proyección.
          </p>
        </>
      )}
    </>
  );
}
