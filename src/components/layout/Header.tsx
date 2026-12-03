import { AtajosTeclado } from "@/components/layout/AtajosTeclado";
import { BotonTema } from "@/components/layout/BotonTema";
import { Logo } from "@/components/layout/Logo";
import { SelectorMercado } from "@/components/layout/SelectorMercado";

/**
 * En celular el menú de mercados ocupa su propia fila, a todo el ancho: al bajar, el logo se va y el
 * menú queda fijo arriba.
 */
export function Header() {
  return (
    <header className="sticky -top-(--header-height) z-40 border-b border-border bg-bg/85 backdrop-blur-md supports-[backdrop-filter]:bg-bg/70 md:top-0">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center px-4 md:h-(--header-height) md:flex-nowrap md:gap-6 md:px-6">
        <div className="flex h-(--header-height) items-center">
          <Logo />
        </div>
        <div className="order-last w-full py-2 md:order-none md:w-auto md:py-0">
          <SelectorMercado />
        </div>
        <div className="ml-auto flex items-center gap-1">
          <BotonTema />
        </div>
      </div>
      <AtajosTeclado />
    </header>
  );
}
