/**
 * Formatos de cifras y fechas de toda la app (D19). Convención chilena: punto para miles, coma
 * para decimales, "billón" = millón de millones y signo menos tipográfico.
 */
import { SITE } from "@/config/site";
import type { MonedaNativa } from "@/types/mercado";

const MENOS = "−";
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const PREFIJO: Record<MonedaNativa, string> = { CLP: "$", USD: "US$ " };

const formateadores = new Map<string, Intl.NumberFormat>();

/** Número en formato chileno, siempre con separador de miles (también en 4 cifras: 1.245). */
export function formatearNumero(valor: number, maxDecimales = 0, minDecimales = 0): string {
  const clave = `${maxDecimales}-${minDecimales}`;
  let formateador = formateadores.get(clave);
  if (!formateador) {
    formateador = new Intl.NumberFormat(SITE.locale, {
      minimumFractionDigits: minDecimales,
      maximumFractionDigits: maxDecimales,
      useGrouping: "always",
    });
    formateadores.set(clave, formateador);
  }
  return formateador.format(valor).replace("-", MENOS);
}

/** `$12.450,50` o `US$ 189,42`. */
export function formatearPrecio(valor: number, moneda: MonedaNativa, decimales = 2): string {
  const signo = valor < 0 ? MENOS : "";
  return `${signo}${PREFIJO[moneda]}${formatearNumero(Math.abs(valor), decimales, decimales)}`;
}

/** Fracción como porcentaje sin signo forzado: 0,046 → `4,60%`. */
export function formatearPorcentaje(fraccion: number, decimales = 2): string {
  return `${formatearNumero(fraccion * 100, decimales, decimales)}%`;
}

/** Variación expresada como fracción (0,0124) → `+1,24%`; `0,00%` sin signo. */
export function formatearVariacion(fraccion: number, decimales = 2): string {
  const porcentaje = Number((fraccion * 100).toFixed(decimales));
  const cifra = formatearNumero(Math.abs(porcentaje), decimales, decimales);
  if (porcentaje === 0) return `${cifra}%`;
  return `${porcentaje > 0 ? "+" : MENOS}${cifra}%`;
}

/** Movimiento en desviaciones típicas (idea 1): `+1,8σ`. */
export function formatearSigma(z: number): string {
  const redondeado = Number(z.toFixed(1));
  const cifra = formatearNumero(Math.abs(redondeado), 1, 1);
  if (redondeado === 0) return `${cifra}σ`;
  return `${redondeado > 0 ? "+" : MENOS}${cifra}σ`;
}

const ESCALAS = [
  { divisor: 1e12, singular: "billón", plural: "billones" },
  { divisor: 1e9, singular: "mil millones", plural: "mil millones" },
  { divisor: 1e6, singular: "millón", plural: "millones" },
] as const;

/** Montos grandes abreviados: `$8,3 billones`, `$450 mil millones`, `US$ 2,9 billones`. */
export function formatearMontoAbreviado(valor: number, moneda: MonedaNativa): string {
  const signo = valor < 0 ? MENOS : "";
  const absoluto = Math.abs(valor);
  const escala = ESCALAS.find((e) => absoluto >= e.divisor);
  if (!escala) return `${signo}${PREFIJO[moneda]}${formatearNumero(absoluto)}`;
  const cantidad = absoluto / escala.divisor;
  const cifra = formatearNumero(cantidad, cantidad < 100 ? 1 : 0);
  const unidad = cifra === "1" ? escala.singular : escala.plural;
  return `${signo}${PREFIJO[moneda]}${cifra} ${unidad}`;
}

/** Volumen abreviado: `1,2 M`, `350 mil`, `820`. */
export function formatearVolumen(valor: number): string {
  if (valor >= 1e6) {
    const millones = valor / 1e6;
    return `${formatearNumero(millones, millones < 100 ? 1 : 0)} M`;
  }
  if (valor >= 1e3) {
    const miles = valor / 1e3;
    return `${formatearNumero(miles, miles < 10 ? 1 : 0)} mil`;
  }
  return formatearNumero(valor);
}

const partesFechaHora = new Intl.DateTimeFormat("en-US", {
  timeZone: SITE.zonaHoraria,
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

function partesEnSantiago(instante: Date | number | string) {
  const partes = Object.fromEntries(
    partesFechaHora.formatToParts(new Date(instante)).map((p) => [p.type, p.value]),
  );
  return {
    dia: Number(partes.day),
    mes: MESES[Number(partes.month) - 1]!,
    año: partes.year!,
    hora: `${partes.hour}:${partes.minute}`,
  };
}

/** Instante en hora de Chile: `3 dic 2026, 12:41`. */
export function formatearFechaHora(instante: Date | number | string): string {
  const { dia, mes, año, hora } = partesEnSantiago(instante);
  return `${dia} ${mes} ${año}, ${hora}`;
}

/** Hora de Chile de un instante: `12:41`. */
export function formatearHora(instante: Date | number | string): string {
  return partesEnSantiago(instante).hora;
}

/**
 * Instante relativo al día de hoy en Chile: `hoy, 16:42`, `ayer, 16:42` o `1 dic, 16:42`
 * (con año solo si es de otro año).
 */
export function formatearMomento(
  instante: Date | number | string,
  ahora: Date | number = Date.now(),
): string {
  const p = partesEnSantiago(instante);
  const hoy = partesEnSantiago(ahora);
  const ayer = partesEnSantiago(new Date(ahora).getTime() - 86_400_000);
  const mismoDia = (a: typeof p, b: typeof p) =>
    a.dia === b.dia && a.mes === b.mes && a.año === b.año;
  if (mismoDia(p, hoy)) return `hoy, ${p.hora}`;
  if (mismoDia(p, ayer)) return `ayer, ${p.hora}`;
  return p.año === hoy.año
    ? `${p.dia} ${p.mes}, ${p.hora}`
    : `${p.dia} ${p.mes} ${p.año}, ${p.hora}`;
}

/** Cambio de una tasa en puntos base: `+12 pb`, `−3 pb`, `0 pb`. */
export function formatearPuntosBase(pb: number): string {
  const redondeado = Math.round(pb);
  if (redondeado === 0) return "0 pb";
  return `${redondeado > 0 ? "+" : MENOS}${formatearNumero(Math.abs(redondeado))} pb`;
}

/** Fecha de calendario `AAAA-MM-DD` (una sesión, sin hora): `3 dic 2026`. */
export function formatearFecha(fechaIso: string): string {
  const [año, mes, dia] = fechaIso.split("-").map(Number);
  return `${dia} ${MESES[(mes ?? 1) - 1]} ${año}`;
}
