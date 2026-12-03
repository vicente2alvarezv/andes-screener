"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/**
 * Con el mercado abierto, vuelve a pedir la página al servidor cada cierto tiempo (solo si la
 * pestaña está visible). El servidor responde desde su caché, así que no multiplica las llamadas
 * a la fuente.
 */
export function RefrescoAutomatico({
  activo,
  cadaSegundos,
}: {
  activo: boolean;
  cadaSegundos: number;
}) {
  const router = useRouter();
  useEffect(() => {
    if (!activo) return;
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, cadaSegundos * 1000);
    return () => window.clearInterval(id);
  }, [activo, cadaSegundos, router]);
  return null;
}
