import Link from "next/link";
import { MERCADOS } from "@/config/mercados";

export default function NoEncontrado() {
  return (
    <div className="mx-auto flex w-full max-w-md flex-col items-center px-4 pt-24 text-center">
      <p className="font-mono text-sm text-text-subtle tabular-nums">404</p>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight text-text">Página no encontrada</h1>
      <p className="mt-2 text-sm text-text-muted">
        La dirección no existe o la acción que buscas no está en el universo de Andes.
      </p>
      <div className="mt-6 flex gap-2">
        {Object.values(MERCADOS).map((mercado) => (
          <Link
            key={mercado.id}
            href={mercado.ruta}
            className="rounded-md border border-border bg-surface px-3 py-1.5 text-sm font-medium text-text hover:bg-surface-2"
          >
            Ir a {mercado.nombre}
          </Link>
        ))}
      </div>
    </div>
  );
}
