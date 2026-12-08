import { ArrowUpRight, Check, Plus } from "lucide-react";
import { CUMBRE_URL, INVERSIONES, enlaceAgregar } from "@/config/mercados";
import { cn } from "@/lib/utils";

/*
 * Todo lo que en Andes invita a Cumbre sale de aquí, con el negro y el azul hielo de Cumbre (D53,
 * clase `tema-cumbre` en globals.css). Los textos
 * describen lo que hace la herramienta; nunca dicen qué comprar ni prometen ganancias (CMF).
 */

/** Marca de Cumbre: el perfil de una cumbre que baja y se aplana, como el riesgo al sumar empresas. */
export function MarcaCumbre({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true" className={cn("size-7 shrink-0", className)}>
      <rect width="28" height="28" rx="8" className="fill-cumbre" />
      <path
        d="M5 20.5 9.5 8l4 7.5 3-4 6.5 9"
        fill="none"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="stroke-cumbre-foreground"
      />
    </svg>
  );
}

const botonCumbre =
  "inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-md bg-cumbre px-4 text-sm font-semibold text-cumbre-foreground transition-[filter] duration-150 hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cumbre";

const PUNTOS = [
  "Junta acciones de Chile y EE.UU. con fondos mutuos en un solo portafolio.",
  "Compara tu mezcla con partes iguales y con un reparto que baja el riesgo propio de cada empresa.",
  "Mira qué habría pasado el último año con cada forma de repartir.",
] as const;

const TITULOS = {
  mercado: "Reparte tu plata para que una caída no se lleve todo",
  fondos: "¿Tienes fondos y acciones? Júntalos en un portafolio",
  afp: "¿Además de la AFP ahorras en fondos o acciones?",
} as const;

/**
 * Curva del riesgo al sumar empresas: baja rápido y se aplana en el riesgo del mercado. Es un
 * dibujo del concepto, sin cifras: los números reales están en Cumbre.
 */
function CurvaRiesgo() {
  return (
    <figure className="flex flex-col gap-2">
      <svg
        viewBox="0 0 240 132"
        role="img"
        aria-label="Dibujo: el riesgo baja al sumar empresas y se aplana en el riesgo del mercado"
        className="h-auto w-full"
      >
        <defs>
          <linearGradient id="cumbre-relleno" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--cumbre)" stopOpacity="0.32" />
            <stop offset="1" stopColor="var(--cumbre)" stopOpacity="0" />
          </linearGradient>
        </defs>
        <line x1="16" y1="112" x2="232" y2="112" stroke="var(--border-strong)" />
        <line x1="16" y1="10" x2="16" y2="112" stroke="var(--border-strong)" />
        <line
          x1="16"
          y1="86"
          x2="232"
          y2="86"
          stroke="var(--text-subtle)"
          strokeDasharray="3 4"
          strokeWidth="1"
        />
        <path
          d="M18 16 C 40 58, 62 74, 96 80 S 170 85, 232 86 L232 112 L18 112 Z"
          fill="url(#cumbre-relleno)"
        />
        <path
          d="M18 16 C 40 58, 62 74, 96 80 S 170 85, 232 86"
          fill="none"
          stroke="var(--cumbre)"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <circle cx="18" cy="16" r="4" fill="var(--cumbre)" />
        <text x="26" y="20" className="fill-text-muted text-[9px]">
          1 empresa
        </text>
        <text x="230" y="80" textAnchor="end" className="fill-text-subtle text-[9px]">
          Riesgo del mercado
        </text>
        <text x="230" y="126" textAnchor="end" className="fill-text-subtle text-[9px]">
          Más empresas →
        </text>
      </svg>
      <figcaption className="text-xs text-text-subtle">
        Al sumar empresas, el riesgo propio de cada una se diluye y queda el del mercado. Cumbre te
        lo muestra con tus empresas y datos reales.
      </figcaption>
    </figure>
  );
}

/** Bloque grande entre secciones: qué es Cumbre, en tres puntos, y el botón para abrirla. */
export function BloqueCumbre({
  variante = "mercado",
  className,
}: {
  variante?: keyof typeof TITULOS;
  className?: string;
}) {
  return (
    <aside
      aria-label="Cumbre"
      className={cn(
        "tema-cumbre relative overflow-hidden rounded-xl border border-border-strong p-5 md:p-6",
        className,
      )}
      style={{
        background:
          "radial-gradient(90% 120% at 100% 0%, color-mix(in oklab, var(--cumbre) 16%, var(--bg)), var(--bg) 60%)",
      }}
    >
      <div className="grid grid-cols-1 items-center gap-6 md:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] md:gap-10">
        <div className="flex flex-col gap-4">
          <p className="flex items-center gap-2 text-sm font-semibold text-text">
            <MarcaCumbre className="size-6" />
            Cumbre
            <span className="font-normal text-text-subtle">· gratis, sin cuenta</span>
          </p>
          <h2 className="text-xl leading-snug font-semibold text-balance text-text md:text-2xl">
            {TITULOS[variante]}
          </h2>
          <ul className="flex flex-col gap-2.5">
            {PUNTOS.map((punto) => (
              <li key={punto} className="flex items-start gap-2.5 text-sm text-text-muted">
                <span
                  aria-hidden="true"
                  className="mt-0.5 grid size-4.5 shrink-0 place-items-center rounded-full bg-cumbre-soft text-cumbre"
                >
                  <Check className="size-3" strokeWidth={3} />
                </span>
                {punto}
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <a href={INVERSIONES.ruta} className={botonCumbre}>
              Abrir Cumbre
              <ArrowUpRight aria-hidden="true" className="size-4" />
            </a>
            <a
              href={CUMBRE_URL}
              className="inline-flex min-h-11 items-center text-sm font-medium text-cumbre underline-offset-4 hover:underline"
            >
              Cómo funciona
            </a>
          </div>
          <p className="text-2xs text-text-subtle">
            Se calcula en tu dispositivo con precios pasados. No es una recomendación de inversión.
          </p>
        </div>
        {/* Con tope de ancho: en pantallas grandes el dibujo y sus rótulos no se agrandan. */}
        <div className="w-full max-w-sm rounded-lg border border-border bg-surface/70 p-4 md:justify-self-end">
          <CurvaRiesgo />
        </div>
      </div>
    </aside>
  );
}

/**
 * Tarjeta "Llévalo a Cumbre" para una ficha: agrega esa acción o fondo al portafolio en Cumbre
 * (`clave` = `chile:SQM-B`, `internacional:NVDA` o `fondo:8118`), o solo abre Cumbre si no hay clave.
 */
export function TarjetaCumbre({
  clave,
  nombre,
  className,
}: {
  clave?: string;
  nombre?: string;
  className?: string;
}) {
  return (
    <aside
      aria-label="Llévalo a Cumbre"
      className={cn(
        "tema-cumbre flex flex-col gap-3 rounded-lg border border-border-strong bg-bg p-3.5 sm:flex-row sm:items-center sm:justify-between sm:gap-5",
        className,
      )}
    >
      <div className="flex items-start gap-3">
        <MarcaCumbre className="size-8" />
        <div className="flex min-w-0 flex-col gap-0.5">
          <p className="text-sm font-semibold text-text">Llévalo a Cumbre</p>
          <p className="text-xs text-text-muted">
            {nombre
              ? `Suma ${nombre} a tu portafolio y mira cuánto riesgo le aporta a tu mezcla.`
              : "Junta tus acciones y fondos en un portafolio y mira cómo bajar el riesgo propio de cada empresa."}
          </p>
        </div>
      </div>
      <a href={clave ? enlaceAgregar(clave) : INVERSIONES.ruta} className={botonCumbre}>
        {clave ? (
          <>
            <Plus aria-hidden="true" className="size-4" strokeWidth={2.5} />
            Agregar a Cumbre
          </>
        ) : (
          <>
            Abrir Cumbre
            <ArrowUpRight aria-hidden="true" className="size-4" />
          </>
        )}
      </a>
    </aside>
  );
}
