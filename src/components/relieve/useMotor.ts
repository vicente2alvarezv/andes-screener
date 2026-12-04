import { useEffect, useState, type RefObject } from "react";
import type { Escena } from "@/lib/relieve/escena";
import type { MotorRelieve } from "./motor/motor";

/**
 * Un solo plato para todo el sitio: al cambiar de mercado se muda de una página a la otra y sigue girando
 * desde donde estaba. La librería 3D se descarga aparte, después de mostrar la página.
 */
let motorCompartido: Promise<MotorRelieve> | null = null;
let apagado = 0;

function pedirMotor(): Promise<MotorRelieve> {
  window.clearTimeout(apagado);
  motorCompartido ??= import("./motor/motor").then((m) => new m.MotorRelieve());
  return motorCompartido;
}

/** Si nadie lo vuelve a pedir en un rato, libera la memoria de la tarjeta gráfica. */
function dejarMotor() {
  window.clearTimeout(apagado);
  apagado = window.setTimeout(() => {
    motorCompartido?.then((m) => m.liberar()).catch(() => undefined);
    motorCompartido = null;
  }, 60_000);
}

interface Lugar {
  contenedor: RefObject<HTMLDivElement | null>;
  arriba: RefObject<HTMLDivElement | null>;
  abajo: RefObject<HTMLDivElement | null>;
}

/** Monta el plato compartido en la página. `fallo` es verdadero si el navegador no dibuja en 3D. */
export function useMotor(
  { contenedor, arriba, abajo }: Lugar,
  escena: Escena,
  alElegir: RefObject<(id: string) => void>,
): { motor: MotorRelieve | null; fallo: boolean } {
  const [motor, setMotor] = useState<MotorRelieve | null>(null);
  const [fallo, setFallo] = useState(false);

  useEffect(() => {
    const lugar = contenedor.current;
    if (!lugar || !arriba.current || !abajo.current) return;
    const anfitrion = {
      contenedor: lugar,
      arriba: arriba.current,
      abajo: abajo.current,
      alElegir: (id: string) => alElegir.current(id),
    };
    let vigente = true;
    let propio: MotorRelieve | null = null;
    pedirMotor()
      .then(async (m) => {
        if (!vigente) return;
        propio = m;
        await m.montar(anfitrion);
        if (vigente) setMotor(m);
      })
      .catch((error: unknown) => {
        console.error("[relieve]", error);
        if (vigente) setFallo(true);
      });
    return () => {
      vigente = false;
      propio?.desmontar(lugar);
      dejarMotor();
    };
  }, [contenedor, arriba, abajo, alElegir]);

  useEffect(() => motor?.mostrar(escena), [motor, escena]);

  return { motor, fallo };
}
