"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { mercadoDesdeAtajo } from "@/lib/atajos";
import { hrefMercado } from "@/lib/url-state";

/** Atajos globales: `C` lleva a Chile e `I` a Internacional. No dibuja nada. */
export function AtajosTeclado() {
  const router = useRouter();

  useEffect(() => {
    function alPresionar(evento: KeyboardEvent) {
      const mercado = mercadoDesdeAtajo(evento);
      if (!mercado) return;
      // Se lee la URL en el momento de la tecla para conservar el periodo vigente.
      const params = new URLSearchParams(window.location.search);
      const destino = hrefMercado(mercado, params);
      if (destino === `${window.location.pathname}${window.location.search}`) return;
      evento.preventDefault();
      router.push(destino);
    }

    window.addEventListener("keydown", alPresionar);
    return () => window.removeEventListener("keydown", alPresionar);
  }, [router]);

  return null;
}
