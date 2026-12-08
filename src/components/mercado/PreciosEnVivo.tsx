"use client";

import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from "react";
import type { MercadoId } from "@/config/mercados";
import { SEGUNDOS_FRESCO, variacionConPrecio } from "@/lib/datos/frescos";
import { formatearPrecio } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { MonedaNativa } from "@/types/mercado";
import { Variacion } from "./Variacion";

/** Último precio y su hora (ISO) de cada símbolo, tal como los entrega `/api/precios`. */
type Precios = Record<string, [number, string]>;

const Contexto = createContext<Precios | null>(null);

/** Con la bolsa cerrada solo se revisa cada minuto si abrió. */
const MS_CERRADA = 60_000;

/**
 * Pide los últimos precios cada 5 s (EE.UU.) o 15 s (Chile) mientras la pestaña está visible y la
 * bolsa abierta, y se
 * los pasa a las celdas de precio y variación (D56). Si una consulta falla, se quedan los últimos
 * que llegaron: nunca se rellena nada. Fuera de este proveedor, las celdas muestran lo del servidor.
 */
export function PreciosEnVivo({ mercado, children }: { mercado: MercadoId; children: ReactNode }) {
  const [precios, setPrecios] = useState<Precios | null>(null);
  useEffect(() => {
    let vigente = true;
    let abierta = true;
    let enCurso = false;
    let ultimoIntento = 0;
    let ultimoTexto = "";
    const pedir = async () => {
      if (enCurso || document.visibilityState !== "visible") return;
      if (!abierta && Date.now() - ultimoIntento < MS_CERRADA) return;
      enCurso = true;
      ultimoIntento = Date.now();
      try {
        const respuesta = await fetch(`/api/precios?mercado=${mercado}`);
        if (!respuesta.ok) return;
        const texto = await respuesta.text();
        if (texto === ultimoTexto) return;
        ultimoTexto = texto;
        const json = JSON.parse(texto) as { abierta: boolean; precios: Precios };
        abierta = json.abierta;
        if (vigente) setPrecios(json.precios);
      } catch {
        // Sin red o respuesta rara: se quedan los últimos precios.
      } finally {
        enCurso = false;
      }
    };
    void pedir();
    // Al mismo ritmo en que el servidor renueva los precios: preguntar más seguido no trae nada
    // nuevo y gasta el cupo de pedidos de Vercel (D56).
    const id = window.setInterval(pedir, SEGUNDOS_FRESCO[mercado] * 1000);
    return () => {
      vigente = false;
      window.clearInterval(id);
    };
  }, [mercado]);
  return <Contexto.Provider value={precios}>{children}</Contexto.Provider>;
}

/** El precio en vivo si es posterior al del servidor; si no, el del servidor. */
function usePrecioVivo(simbolo: string, precio: number | null, hora: string | null) {
  const vivo = useContext(Contexto)?.[simbolo];
  const usar = vivo && (hora === null || Date.parse(vivo[1]) > Date.parse(hora));
  const actual = usar ? vivo[0] : precio;
  // Al cambiar el precio, la celda brilla un momento: verde si subió, rojo si bajó (§8.5).
  const anterior = useRef(actual);
  const [brillo, setBrillo] = useState<"sube" | "baja" | null>(null);
  useEffect(() => {
    const previo = anterior.current;
    anterior.current = actual;
    if (previo === null || actual === null || previo === actual) return;
    setBrillo(actual > previo ? "sube" : "baja");
    const id = window.setTimeout(() => setBrillo(null), 900);
    return () => window.clearTimeout(id);
  }, [actual]);
  return { actual, brillo };
}

const claseBrillo = (brillo: "sube" | "baja" | null) =>
  cn(
    "-mx-1 rounded px-1 whitespace-nowrap transition-colors duration-700",
    brillo === "sube" && "bg-positive-soft duration-0",
    brillo === "baja" && "bg-negative-soft duration-0",
  );

/** Precio de una fila que se mueve en vivo. */
export function PrecioVivo({
  simbolo,
  precio,
  hora,
  moneda,
}: {
  simbolo: string;
  precio: number | null;
  hora: string | null;
  moneda: MonedaNativa;
}) {
  const { actual, brillo } = usePrecioVivo(simbolo, precio, hora);
  return (
    <span className={claseBrillo(brillo)}>
      {actual === null ? "—" : formatearPrecio(actual, moneda)}
    </span>
  );
}

/** Variación del periodo recalculada con el precio en vivo, sobre la misma base. */
export function VariacionViva({
  simbolo,
  precio,
  hora,
  valor,
  ...resto
}: {
  simbolo: string;
  precio: number | null;
  hora: string | null;
} & ComponentProps<typeof Variacion>) {
  const { actual, brillo } = usePrecioVivo(simbolo, precio, hora);
  const variacion =
    actual !== null && actual !== precio ? variacionConPrecio(valor, precio, actual) : valor;
  return (
    <span className={claseBrillo(brillo)}>
      <Variacion valor={variacion} {...resto} />
    </span>
  );
}
