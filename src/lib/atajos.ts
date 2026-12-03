import { FUTUROS, MERCADO_IDS, MERCADOS, type SeccionId } from "@/config/mercados";

/** ¿El foco está en un lugar donde la persona escribe texto? */
export function esCampoEditable(target: EventTarget | null): boolean {
  if (!target || typeof (target as Element).closest !== "function") return false;
  const elemento = target as HTMLElement;
  if (elemento.isContentEditable) return true;
  return (
    elemento.closest(
      'input, textarea, select, [contenteditable=""], [contenteditable="true"], [role="textbox"], [role="combobox"]',
    ) !== null
  );
}

type EventoTeclado = Pick<
  KeyboardEvent,
  "key" | "ctrlKey" | "metaKey" | "altKey" | "shiftKey" | "repeat" | "defaultPrevented" | "target"
>;

/**
 * Traduce una tecla a una sección (`c` → Chile, `i` → Estados Unidos, `f` → Futuros).
 * Ignora combinaciones con modificadores para no pisar atajos del navegador
 * (Ctrl+C, Cmd+I…) y cualquier tecla mientras se escribe en un campo.
 */
export function seccionDesdeAtajo(evento: EventoTeclado): SeccionId | null {
  if (evento.defaultPrevented || evento.repeat) return null;
  if (evento.ctrlKey || evento.metaKey || evento.altKey || evento.shiftKey) return null;
  if (esCampoEditable(evento.target)) return null;

  const tecla = evento.key.toLowerCase();
  if (tecla === FUTUROS.atajo) return FUTUROS.id;
  return MERCADO_IDS.find((id) => MERCADOS[id].atajo === tecla) ?? null;
}
