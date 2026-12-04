"use client";

/** Un error inesperado no se lleva el menú: la persona puede reintentar o cambiar de sección. */
export default function ErrorMercados() {
  return (
    <div className="mx-auto flex w-full max-w-md flex-col items-center gap-4 px-4 py-20 text-center">
      <h1 className="text-xl font-semibold text-text">No pudimos cargar esta página</h1>
      <p className="text-sm text-text-muted">
        Puede ser un problema pasajero con la fuente de datos. Intenta de nuevo en unos segundos.
      </p>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="inline-flex h-11 items-center rounded-md bg-primary px-5 text-sm font-semibold text-primary-foreground"
      >
        Reintentar
      </button>
    </div>
  );
}
