import type { Metadata } from "next";
import { SITE } from "@/config/site";

export const metadata: Metadata = {
  title: "Fuentes y metodología",
  description: "De dónde vienen los datos de Andes, con qué retraso y cómo se calculan.",
};

const FUENTES_PREVISTAS = [
  {
    nombre: "Yahoo Finance (vía la librería yahoo-finance2)",
    uso: "Precios, históricos y métricas de acciones de Chile y EE.UU.",
    nota: "Fuente no oficial. Declara un retraso de 20 min para la Bolsa de Santiago y de 15 min para EE.UU.",
  },
  {
    nombre: "API de la CMF y mindicador.cl",
    uso: "Dólar observado, UF y euro.",
    nota: "Valores oficiales publicados una vez al día.",
  },
  {
    nombre: "Feeds RSS de medios económicos",
    uso: "Noticias de cada mercado, con enlace a la fuente original.",
    nota: "Solo se muestran título, extracto entregado por el medio y enlace.",
  },
] as const;

export default function PaginaAcerca() {
  return (
    <article className="mx-auto w-full max-w-3xl px-4 pt-8 md:px-6 md:pt-12">
      <h1 className="text-2xl font-semibold tracking-tight text-text md:text-3xl">
        Fuentes y metodología
      </h1>
      <p className="mt-3 text-md text-text-muted">
        {SITE.nombreCompleto} está en construcción. Esta página se completará a medida que cada
        fuente quede conectada y verificada. Por ahora la aplicación no muestra datos de mercado.
      </p>

      <h2 className="mt-10 text-lg font-semibold text-text">Fuentes previstas</h2>
      <ul className="mt-4 divide-y divide-border rounded-lg border border-border bg-surface">
        {FUENTES_PREVISTAS.map((fuente) => (
          <li key={fuente.nombre} className="px-4 py-3.5">
            <p className="text-sm font-medium text-text">{fuente.nombre}</p>
            <p className="mt-0.5 text-sm text-text-muted">{fuente.uso}</p>
            <p className="mt-1 text-xs text-text-subtle">{fuente.nota}</p>
          </li>
        ))}
      </ul>

      <h2 className="mt-10 text-lg font-semibold text-text">Aviso</h2>
      <p className="mt-3 text-sm text-text-muted">{SITE.avisoLegal}</p>
    </article>
  );
}
