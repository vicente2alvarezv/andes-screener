import Link from "next/link";
import { LogoMarca } from "@/components/layout/Logo";
import { SITE } from "@/config/site";

export function Footer() {
  return (
    <footer className="mt-16 border-t border-border">
      <div className="mx-auto flex max-w-[1440px] flex-col gap-3 px-4 py-6 text-xs text-text-subtle sm:flex-row sm:items-center sm:justify-between md:px-6">
        <div className="flex items-center gap-2">
          <LogoMarca className="size-4 opacity-80" />
          <p>{SITE.avisoLegal}</p>
        </div>
        <Link
          href="/acerca"
          className="shrink-0 font-medium text-text-muted underline-offset-4 hover:text-text hover:underline"
        >
          Fuentes y metodología
        </Link>
      </div>
    </footer>
  );
}
