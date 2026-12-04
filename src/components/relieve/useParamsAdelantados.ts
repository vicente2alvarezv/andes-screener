import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

/**
 * Los parámetros de la URL, adelantados: al tocar un enlace de esta misma página (periodo, sector, color…)
 * entrega los nuevos al instante, sin esperar la respuesta del servidor. El plato ya tiene los datos.
 */
export function useParamsAdelantados(): {
  params: URLSearchParams;
  irA: (href: string) => void;
} {
  const router = useRouter();
  const actual = useSearchParams().toString();
  const [adelanto, setAdelanto] = useState<string | null>(null);
  const [vista, setVista] = useState(actual);
  if (vista !== actual) {
    // La URL cambió de verdad: manda ella.
    setVista(actual);
    setAdelanto(null);
  }

  useEffect(() => {
    const anticipar = (e: MouseEvent) => {
      if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      const enlace = e.target instanceof Element ? e.target.closest("a[href]") : null;
      if (!(enlace instanceof HTMLAnchorElement) || enlace.target === "_blank") return;
      const url = new URL(enlace.href);
      if (url.origin === location.origin && url.pathname === location.pathname && !url.hash) {
        setAdelanto(url.searchParams.toString());
      }
    };
    document.addEventListener("click", anticipar, true);
    return () => document.removeEventListener("click", anticipar, true);
  }, []);

  const params = useMemo(() => new URLSearchParams(adelanto ?? actual), [adelanto, actual]);
  return {
    params,
    irA: (href) => {
      setAdelanto(href.split("?")[1] ?? "");
      router.push(href, { scroll: false });
    },
  };
}
