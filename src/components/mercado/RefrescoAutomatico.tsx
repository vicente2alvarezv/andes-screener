"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

/**
 * Vuelve a pedir la página al servidor cada `cadaSegundos` mientras la pestaña está visible, y al
 * volver a la pestaña si pasó ese tiempo. El servidor responde desde su caché, así que no
 * multiplica las llamadas a las fuentes.
 *
 * Con `pronto`, la página muestra datos guardados de hace rato: pide los nuevos a los pocos
 * segundos (hasta 3 veces, por si la fuente está caída).
 */
export function RefrescoAutomatico({
  cadaSegundos,
  pronto,
}: {
  cadaSegundos: number;
  pronto: boolean;
}) {
  const router = useRouter();
  const intentos = useRef(0);
  useEffect(() => {
    if (!pronto) {
      intentos.current = 0;
      return;
    }
    const id = window.setInterval(() => {
      if (intentos.current >= 3) return window.clearInterval(id);
      intentos.current++;
      router.refresh();
    }, 5000);
    return () => window.clearInterval(id);
  }, [pronto, router]);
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
