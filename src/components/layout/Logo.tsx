import Link from "next/link";
import { SITE } from "@/config/site";
import { cn } from "@/lib/utils";

/** Marca de Andes: una cordillera que también se lee como un gráfico de precios. */
export function LogoMarca({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={cn("size-6 shrink-0", className)}
    >
      <rect width="24" height="24" rx="6" className="fill-primary/12" />
      <path
        d="M4 17.5 8.6 9.5l3 4.6 3.4-7.6 5 11"
        className="stroke-primary"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Logo() {
  return (
    <Link
      href="/"
      className="flex shrink-0 items-center gap-2 rounded-md outline-offset-4"
      aria-label={`${SITE.nombreCompleto}, inicio`}
    >
      <LogoMarca />
      <span className="hidden text-md font-semibold tracking-tight text-text sm:inline">
        {SITE.nombre}
      </span>
    </Link>
  );
}
