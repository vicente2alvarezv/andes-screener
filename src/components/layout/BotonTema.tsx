"use client";

import { Moon, Sun } from "lucide-react";
import { useLayoutEffect, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { CLAVE_TEMA } from "@/config/site";

type Tema = "dark" | "light";

function leerTemaGuardado(): Tema | null {
  try {
    const valor = localStorage.getItem(CLAVE_TEMA);
    return valor === "light" || valor === "dark" ? valor : null;
  } catch {
    return null; // Navegación privada o almacenamiento bloqueado.
  }
}

function suscribir(avisar: () => void) {
  const observador = new MutationObserver(avisar);
  observador.observe(document.documentElement, { attributeFilter: ["data-theme"] });
  return () => observador.disconnect();
}

const temaActual = (): Tema =>
  document.documentElement.dataset.theme === "light" ? "light" : "dark";
const temaServidor = (): Tema => "dark";

export function BotonTema() {
  const tema = useSyncExternalStore(suscribir, temaActual, temaServidor);

  // En desarrollo, Strict Mode remonta <html> y borra el atributo que puso el script inicial.
  useLayoutEffect(() => {
    const guardado = leerTemaGuardado();
    if (guardado) document.documentElement.dataset.theme = guardado;
  }, []);

  function alternar() {
    const siguiente: Tema = tema === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = siguiente;
    try {
      localStorage.setItem(CLAVE_TEMA, siguiente);
    } catch {
      // Sin almacenamiento el cambio dura solo esta visita.
    }
  }

  const etiqueta = tema === "dark" ? "Cambiar a tema claro" : "Cambiar a tema oscuro";
  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={alternar}
      aria-label={etiqueta}
      title={etiqueta}
      className="size-10 text-text-muted hover:text-text sm:size-8"
    >
      {tema === "dark" ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
    </Button>
  );
}

/** Script que fija el tema guardado antes del primer pintado (evita el destello). */
export const SCRIPT_TEMA = `(function(){try{var t=localStorage.getItem(${JSON.stringify(CLAVE_TEMA)});if(t==="light"||t==="dark")document.documentElement.setAttribute("data-theme",t)}catch(e){}})()`;
