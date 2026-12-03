import { AtajosTeclado } from "@/components/layout/AtajosTeclado";
import { BotonTema } from "@/components/layout/BotonTema";
import { Logo } from "@/components/layout/Logo";
import { SelectorMercado } from "@/components/layout/SelectorMercado";

export function Header() {
  return (
    <header className="sticky top-0 z-40 h-(--header-height) border-b border-border bg-bg/85 backdrop-blur-md supports-[backdrop-filter]:bg-bg/70">
      <div className="mx-auto flex h-full max-w-[1440px] items-center gap-3 px-4 sm:gap-5 md:px-6">
        <Logo />
        <SelectorMercado />
        <div className="ml-auto flex items-center gap-1">
          <BotonTema />
        </div>
      </div>
      <AtajosTeclado />
    </header>
  );
}
