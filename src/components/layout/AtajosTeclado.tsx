"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { seccionDesdeAtajo } from "@/lib/atajos";
import { hrefSeccion } from "@/lib/url-state";

/** Atajos globales: `C` lleva a Chile, `I` a Estados Unidos, `F` a Futuros, `O` a Fondos y `M` a Mis inversiones. No dibuja nada. */
export function AtajosTeclado() {
  const router = useRouter();

  useEffect(() => {
    function alPresionar(evento: KeyboardEvent) {
      const seccion = seccionDesdeAtajo(evento);
      if (!seccion) return;
      // Se lee la URL en el momento de la tecla para conservar el periodo vigente.
      const params = new URLSearchParams(window.location.search);
      const destino = hrefSeccion(seccion, params);
      if (destino === `${window.location.pathname}${window.location.search}`) return;
      evento.preventDefault();
      // Mis inversiones está en otro sitio (Cumbre): ahí se navega como con un enlace normal.
      if (/^https?:/.test(destino)) window.location.assign(destino);
      else router.push(destino);
    }

    window.addEventListener("keydown", alPresionar);
    return () => window.removeEventListener("keydown", alPresionar);
  }, [router]);

  return null;
}
