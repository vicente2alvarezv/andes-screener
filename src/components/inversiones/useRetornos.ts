"use client";

import { useEffect, useState } from "react";
import type { RetornosSemanales } from "@/lib/calculos/analisis-inversiones";

/** Retornos de todas las acciones: se piden una vez por visita y el cálculo queda en el dispositivo. */
export function useRetornos() {
  const [datos, setDatos] = useState<RetornosSemanales | "cargando" | "error">("cargando");
  const [intento, setIntento] = useState(0);
  useEffect(() => {
    const control = new AbortController();
    fetch("/api/retornos", { signal: control.signal })
      .then(async (r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        setDatos((await r.json()) as RetornosSemanales);
      })
      .catch(() => {
        if (!control.signal.aborted) setDatos("error");
      });
    return () => control.abort();
  }, [intento]);
  const reintentar = () => {
    setDatos("cargando");
    setIntento((n) => n + 1);
  };
  return { datos, reintentar };
}
