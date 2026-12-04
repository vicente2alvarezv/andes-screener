"use client";

import { Pencil, Plus } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import {
  borrarPortafolio,
  crearPortafolio,
  LARGO_NOMBRE,
  portafolioActivo,
  renombrarPortafolio,
  verPortafolio,
  type Portafolios,
} from "@/lib/inversiones";
import { cn } from "@/lib/utils";

const CHIP =
  "inline-flex h-11 shrink-0 items-center gap-2 rounded-full border px-4 text-md font-medium whitespace-nowrap transition-colors";

/** Pestañas con los portafolios de la persona, y el cuadro para crear, renombrar o borrar. */
export function SelectorPortafolio({ portafolios }: { portafolios: Portafolios }) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const [modo, setModo] = useState<"crear" | "editar">("crear");
  const [nombre, setNombre] = useState("");
  const [confirmar, setConfirmar] = useState(false);
  const activo = portafolioActivo(portafolios);

  const abrir = (nuevoModo: typeof modo) => {
    setModo(nuevoModo);
    setNombre(nuevoModo === "editar" ? activo.nombre : "");
    setConfirmar(false);
    dialogo.current?.showModal();
  };
  const guardar = (e: FormEvent) => {
    e.preventDefault();
    if (modo === "crear") crearPortafolio(nombre);
    else renombrarPortafolio(nombre);
    dialogo.current?.close();
  };

  return (
    <div className="flex items-center gap-2">
      <div
        role="group"
        aria-label="Tus portafolios"
        className="-mx-4 flex min-w-0 gap-2 overflow-x-auto px-4 py-1 md:mx-0 md:px-0"
      >
        {portafolios.lista.map((p) => (
          <button
            key={p.id}
            type="button"
            aria-pressed={p.id === activo.id}
            onClick={() => (p.id === activo.id ? abrir("editar") : verPortafolio(p.id))}
            title={p.id === activo.id ? "Cambiar nombre o borrar" : undefined}
            className={cn(
              CHIP,
              p.id === activo.id
                ? "border-text bg-text text-bg"
                : "border-border-strong text-text hover:bg-surface-2",
            )}
          >
            {p.nombre}
            {p.id === activo.id && (
              <>
                <Pencil aria-hidden="true" className="size-3.5 opacity-70" />
                <span className="sr-only">, editar</span>
              </>
            )}
          </button>
        ))}
        <button
          type="button"
          onClick={() => abrir("crear")}
          className={cn(CHIP, "border-dashed border-border-strong text-primary hover:bg-surface-2")}
        >
          <Plus aria-hidden="true" className="size-4" strokeWidth={2.5} />
          {/* Con varios portafolios, el nombre corto deja el botón a la vista en celular. */}
          <span className={cn(portafolios.lista.length > 1 && "max-md:sr-only")}>
            Crear portafolio
          </span>
        </button>
      </div>
      <dialog
        ref={dialogo}
        aria-labelledby="portafolio-titulo"
        onClick={(e) => {
          if (e.target === e.currentTarget) e.currentTarget.close();
        }}
        className="m-auto w-full max-w-md rounded-xl border border-border-strong bg-surface text-text backdrop:bg-bg/80 max-sm:mt-24 max-sm:w-[calc(100%-2rem)]"
      >
        <form onSubmit={guardar} className="flex flex-col gap-5 p-5">
          <h2 id="portafolio-titulo" className="text-lg font-semibold">
            {modo === "crear" ? "Crear portafolio" : "Editar portafolio"}
          </h2>
          <label className="flex flex-col gap-2 text-sm text-text-muted">
            Nombre
            <input
              type="text"
              required
              autoFocus
              autoComplete="off"
              maxLength={LARGO_NOMBRE}
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              placeholder="Por ejemplo: Largo plazo"
              className="h-12 rounded-md border border-border-strong bg-bg px-3.5 text-[16px] text-text placeholder:text-text-subtle"
            />
          </label>
          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              className="h-11 flex-1 rounded-md bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
            >
              {modo === "crear" ? "Crear" : "Guardar"}
            </button>
            <button
              type="button"
              onClick={() => dialogo.current?.close()}
              className="h-11 rounded-md border border-border-strong px-5 text-sm font-medium hover:bg-surface-2"
            >
              Cancelar
            </button>
          </div>
          {modo === "editar" && (
            <button
              type="button"
              onClick={() => {
                if (!confirmar) return setConfirmar(true);
                borrarPortafolio();
                dialogo.current?.close();
              }}
              className="h-11 rounded-md text-sm font-medium text-negative hover:bg-negative-soft"
            >
              {confirmar ? `Sí, borrar “${activo.nombre}”` : "Borrar este portafolio"}
            </button>
          )}
        </form>
      </dialog>
    </div>
  );
}
