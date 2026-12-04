"use client";

import { useSyncExternalStore } from "react";
import { obtenerPortafolios, suscribirPortafolios, type Portafolios } from "@/lib/inversiones";

const enServidor = () => null;

/** Portafolios guardados en este navegador; `null` mientras la página no termina de cargar. */
export function usePortafolios(): Portafolios | null {
  return useSyncExternalStore<Portafolios | null>(
    suscribirPortafolios,
    obtenerPortafolios,
    enServidor,
  );
}
