"use client";

import { Search, X } from "lucide-react";
import { useRef, useState } from "react";
import { MERCADOS } from "@/config/mercados";
import { buscarAcciones } from "@/lib/buscar-acciones";
import { BotonInversion } from "./BotonInversion";
import type { AccionInversion } from "./MisInversiones";

/** Lupa para encontrar acciones de los dos mercados y agregarlas a la lista. */
export function Buscador({ acciones }: { acciones: readonly AccionInversion[] }) {
  const [texto, setTexto] = useState("");
  const campo = useRef<HTMLInputElement>(null);
  const resultados = buscarAcciones(acciones, texto);

  return (
    <div role="search" className="flex flex-col gap-2">
      <div className="relative">
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-text-muted"
        />
        {/* 16 px: con menos, el iPhone acerca la pantalla al escribir. */}
        <input
          ref={campo}
          type="text"
          inputMode="search"
          enterKeyHint="search"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          placeholder="Busca: Nvidia, Copec…"
          aria-label="Buscar una acción para agregarla"
          className="h-13 w-full rounded-lg border border-border-strong bg-surface pr-12 pl-12 text-[16px] text-text placeholder:text-text-subtle focus-visible:outline-2 focus-visible:outline-primary"
        />
        {texto && (
          <button
            type="button"
            aria-label="Borrar la búsqueda"
            onClick={() => {
              setTexto("");
              campo.current?.focus();
            }}
            className="absolute top-1 right-1 flex size-11 items-center justify-center rounded-md text-text-muted hover:text-text"
          >
            <X aria-hidden="true" className="size-5" />
          </button>
        )}
      </div>
      <p role="status" className="sr-only">
        {texto.trim() ? `${resultados.length} resultados` : ""}
      </p>
      {texto.trim() !== "" &&
        (resultados.length > 0 ? (
          <ul
            aria-label="Resultados"
            className="rounded-lg border border-border bg-surface px-4 py-1"
          >
            {resultados.map((a) => (
              <li
                key={a.clave}
                className="flex items-center justify-between gap-3 border-b border-border py-2 last:border-b-0"
              >
                <span className="min-w-0">
                  <span className="block truncate text-md font-medium text-text">
                    {a.nombreCorto}
                  </span>
                  <span className="block truncate text-xs text-text-muted">
                    {a.ticker} · {MERCADOS[a.mercado].nombre}
                  </span>
                </span>
                <BotonInversion mercado={a.mercado} ticker={a.ticker} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-1 py-2 text-sm text-text-muted">
            No está en la lista de Andes. Por ahora hay {acciones.length} acciones: las del MSCI
            IPSA y las mayores de Estados Unidos.
          </p>
        ))}
    </div>
  );
}
