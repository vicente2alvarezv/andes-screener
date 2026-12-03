function Bloque({ className }: { className: string }) {
  return <div className={`animate-pulse rounded-lg bg-surface-2 ${className}`} />;
}

/** Mientras llegan los datos: la misma forma que el contenido final (§8.5), sin cifras. */
export function EsqueletoMercado() {
  return (
    <div aria-busy="true" aria-label="Cargando datos del mercado" className="flex flex-col gap-4">
      <Bloque className="h-9" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Bloque key={i} className="h-32" />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Bloque className="h-80 lg:col-span-8 lg:h-[600px]" />
        <Bloque className="h-80 lg:col-span-4 lg:h-[600px]" />
      </div>
      <Bloque className="h-96" />
    </div>
  );
}
