import { Info } from "lucide-react";
import type { ReactNode } from "react";
import { IconoMercado } from "@/components/layout/IconoMercado";
import { SeccionPendiente } from "@/components/mercado/SeccionPendiente";
import { SelectorPeriodo } from "@/components/mercado/SelectorPeriodo";
import { MERCADOS, type MercadoId } from "@/config/mercados";

function Encabezado({ mercado }: { mercado: MercadoId }) {
  const { titulo, bolsas, indicePrincipal, moneda } = MERCADOS[mercado];
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <p className="flex items-center gap-2 text-xs font-medium text-text-subtle">
          <IconoMercado mercado={mercado} />
          <span>
            {bolsas} · {indicePrincipal} · {moneda}
          </span>
        </p>
        <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-text md:text-3xl">
          {titulo}
        </h1>
      </div>
      <SelectorPeriodo />
    </div>
  );
}

/**
 * Estructura común de /chile e /internacional: mismo layout y mismos componentes,
 * solo cambian los datos, la moneda y las fuentes.
 */
export function PaginaMercado({
  mercado,
  contenido,
}: {
  mercado: MercadoId;
  /** Secciones con datos reales; sin esto se muestran los paneles de "en construcción". */
  contenido?: ReactNode;
}) {
  if (contenido) {
    return (
      <div className="mx-auto w-full max-w-[1440px] px-4 pt-6 pb-10 md:px-6 md:pt-8">
        <Encabezado mercado={mercado} />
        <div className="mt-5">{contenido}</div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 pt-6 md:px-6 md:pt-8">
      <Encabezado mercado={mercado} />

      <p
        role="note"
        className="mt-5 flex items-start gap-2.5 rounded-lg border border-border bg-accent-soft px-3.5 py-2.5 text-sm text-text-muted"
      >
        <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
        <span>
          <strong className="font-medium text-text">Andes está en construcción.</strong> Esta página
          todavía no muestra cotizaciones: las cifras reales llegan en la Fase 2. Nada de lo que ves
          aquí es un dato de mercado.
        </span>
      </p>

      <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-12">
        <SeccionPendiente
          className="lg:col-span-12"
          titulo="Indicadores"
          fase={2}
          descripcion={
            mercado === "chile"
              ? "MSCI IPSA, dólar observado, UF y cobre, con su variación en el periodo y un mini gráfico."
              : "S&P 500, Nasdaq Composite, Dow Jones, VIX y bono del Tesoro a 10 años."
          }
        />
        <SeccionPendiente
          className="min-h-72 lg:col-span-8 lg:min-h-[420px]"
          titulo="Mapa de calor"
          fase={2}
          descripcion="Empresas agrupadas por sector. El tamaño es la capitalización bursátil y el color, la variación en el periodo elegido."
        />
        <SeccionPendiente
          className="lg:col-span-4"
          titulo="Rankings"
          fase={2}
          descripcion="Mayores alzas, mayores caídas y acciones más transadas del periodo."
        />
        <SeccionPendiente
          className="min-h-48 lg:col-span-12"
          titulo="Screener"
          fase={2}
          descripcion="Tabla completa con orden, filtros por sector, capitalización, variación, P/U y dividendos, selector de columnas y exportación a CSV."
        />
        <SeccionPendiente
          className="lg:col-span-12"
          titulo="Noticias"
          fase={4}
          descripcion="Noticias recientes del mercado con su fuente, hora y las empresas mencionadas."
        />
      </div>
    </div>
  );
}
