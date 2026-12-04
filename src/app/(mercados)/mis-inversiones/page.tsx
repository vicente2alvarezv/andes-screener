import type { Metadata } from "next";
import { io } from "next/cache";
import { Suspense } from "react";
import { MisInversiones } from "@/components/inversiones/MisInversiones";
import { FichaAccion } from "@/components/mercado/FichaAccion";
import { RefrescoAutomatico } from "@/components/mercado/RefrescoAutomatico";
import { DEFINICIONES } from "@/config/definiciones";
import { MERCADO_IDS } from "@/config/mercados";
import { NOMBRE_PERIODO } from "@/config/periodos";
import { paraFicha } from "@/lib/datos/filas";
import { obtenerMercado } from "@/lib/datos/mercado";
import { claveInversion } from "@/lib/inversiones";

export const metadata: Metadata = {
  title: "Mis inversiones",
  description:
    "Crea tu portafolio con acciones de Chile y Estados Unidos, míralo frente al mercado con el CAPM y optimiza su riesgo.",
};

/**
 * Envía las acciones de los dos mercados y el navegador muestra las elegidas: así la lista de cada
 * persona nunca llega al servidor.
 */
async function Datos() {
  // Todo se pide al visitar: sin esto, el build guardaría datos y los regeneraría sin visitas.
  await io();
  const grupos = await Promise.all(
    MERCADO_IDS.map(async (mercado) => {
      const { moneda } = DEFINICIONES[mercado];
      const { filas, indicadores } = await obtenerMercado(mercado, "1D", moneda);
      return { mercado, moneda, filas, indicadores };
    }),
  );
  return (
    <>
      <RefrescoAutomatico cadaSegundos={180} pronto={false} />
      {grupos.map(({ mercado, moneda, filas }) => (
        <FichaAccion
          key={mercado}
          mercado={mercado}
          moneda={moneda}
          periodo={NOMBRE_PERIODO["1D"]}
          filas={filas.map(paraFicha)}
        />
      ))}
      <MisInversiones
        dolar={
          grupos
            .flatMap((g) => g.indicadores)
            .find((i) => i.codigo === "usdclp" && i.variacion !== null)?.variacion ?? null
        }
        acciones={grupos.flatMap(({ mercado, filas }) =>
          filas.map((f) => ({
            clave: claveInversion(mercado, f.ticker),
            mercado,
            ticker: f.ticker,
            simbolo: f.simbolo,
            nombre: f.nombre,
            nombreCorto: f.nombreCorto,
            precio: f.precio,
            variacion: f.variacion,
            aproximada: f.aproximada,
            motivo: f.motivo,
          })),
        )}
      />
    </>
  );
}

export default function PaginaMisInversiones() {
  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 pt-6 pb-10 md:px-6 md:pt-8">
      <h1 className="text-2xl font-semibold tracking-tight text-text md:text-3xl">
        Mis inversiones
      </h1>
      <p className="mt-1.5 text-sm text-text-muted">
        Tus portafolios se guardan solo en este dispositivo, sin cuenta.
      </p>
      <div className="mt-5">
        <Suspense fallback={<div className="h-64 animate-pulse rounded-lg bg-surface-2" />}>
          <Datos />
        </Suspense>
      </div>
    </div>
  );
}
