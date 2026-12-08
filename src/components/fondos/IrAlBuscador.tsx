"use client";

import { Search } from "lucide-react";

/** Botón junto al título: el buscador quedó bajo el ranking y alguien no lo vio. */
export function IrAlBuscador() {
  return (
    <button
      type="button"
      onClick={() => {
        const campo = document.getElementById("buscar-fondo");
        if (!campo) return;
        const quieto = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        campo
          .closest("section")
          ?.scrollIntoView({ behavior: quieto ? "auto" : "smooth", block: "start" });
        campo.focus({ preventScroll: true });
      }}
      className="flex h-11 shrink-0 items-center gap-2 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground transition-opacity duration-150 hover:opacity-90"
    >
      <Search aria-hidden="true" className="size-4" />
      Buscar mi fondo
    </button>
  );
}
