"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/**
 * Vuelve a pedir la página al servidor cada `cadaSegundos` mientras la pestaña está visible, y al
 * volver a la pestaña si pasó ese tiempo. El servidor responde desde su caché, así que no
 * multiplica las llamadas a las fuentes.
 */
export function RefrescoAutomatico({ cadaSegundos }: { cadaSegundos: number }) {
  const router = useRouter();
  useEffect(() => {
    let ultimo = Date.now();
    const refrescar = () => {
      ultimo = Date.now();
      router.refresh();
    };
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") refrescar();
    }, cadaSegundos * 1000);
    const alVolver = () => {
      if (document.visibilityState === "visible" && Date.now() - ultimo >= cadaSegundos * 1000) {
        refrescar();
      }
    };
    document.addEventListener("visibilitychange", alVolver);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", alVolver);
    };
  }, [cadaSegundos, router]);
  return null;
}
