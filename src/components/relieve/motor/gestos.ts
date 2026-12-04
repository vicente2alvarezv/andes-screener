import { usarRueda } from "@/lib/relieve/giro";
import type { Punto } from "@/lib/relieve/zoom";

/** Lo que el plato sabe hacer cuando alguien lo toca. Las distancias van en píxeles. */
export interface PlatoInteractivo {
  /** Bloque que está bajo un punto del lienzo. */
  bloqueEn(x: number, y: number): string | null;
  apretar(id: string | null): void;
  senalar(id: string | null): void;
  elegir(id: string): void;
  /** Gira mientras el dedo se mueve. */
  arrastrar(dx: number): void;
  /** El dedo lo soltó con esta velocidad (px/s): sigue girando y frena solo. */
  soltar(velocidad: number): void;
  /** Giro de la rueda del mouse, en radianes. */
  rodar(giro: number): void;
  /** Dos dedos que se separan `factor` veces y van de un punto a otro del lienzo. */
  acercar(factor: number, antes: Punto, ahora: Punto): void;
  /** Los dedos se levantaron: el zoom se queda donde está. */
  fijarZoom(): void;
}

/** Movimiento desde el que un toque deja de ser un toque y pasa a ser un giro. */
const TOLERANCIA_TOQUE = 9;

/**
 * Conecta dedo, mouse y rueda con el plato. El lienzo usa `touch-action: pan-y`: deslizar hacia el lado
 * gira el plato y deslizar hacia arriba o abajo mueve la página, como siempre. Dos dedos acercan.
 */
export function conectarGestos(lienzo: HTMLCanvasElement, plato: PlatoInteractivo): void {
  const dedos = new Map<number, { x: number; y: number }>();
  let recorrido = 0;
  let girando = false;
  let pinza: (Punto & { separacion: number }) | null = null;
  let velocidad = 0;
  let ultimoMovimiento = 0;
  let espera = 0;
  let ruedaGastada = 0;
  let finDeZoom = 0;

  /** Punto medio de los dos dedos (en el lienzo) y cuánto se separan. */
  const medirPinza = () => {
    const [a, b] = [...dedos.values()];
    if (!a || !b) return null;
    const marco = lienzo.getBoundingClientRect();
    return {
      x: (a.x + b.x) / 2 - marco.left,
      y: (a.y + b.y) / 2 - marco.top,
      separacion: Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)),
    };
  };

  // Con dos dedos manda el plato: sin esto el navegador desplazaría la página o la agrandaría entera.
  for (const tipo of ["touchstart", "touchmove"] as const) {
    lienzo.addEventListener(
      tipo,
      (e) => {
        if (e.touches.length > 1 && e.cancelable) e.preventDefault();
      },
      { passive: false },
    );
  }

  lienzo.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    dedos.set(e.pointerId, { x: e.clientX, y: e.clientY });
    lienzo.setPointerCapture(e.pointerId);
    plato.senalar(null);
    window.clearTimeout(espera);
    velocidad = 0;
    ultimoMovimiento = e.timeStamp;
    if (dedos.size > 1) {
      // Llegó otro dedo: lo que era un giro pasa a ser un acercamiento.
      if (girando) plato.soltar(0);
      girando = false;
      pinza = medirPinza();
      plato.apretar(null);
      return;
    }
    recorrido = 0;
    // Espera un instante antes de hundir el bloque: puede ser el comienzo de un desplazamiento.
    const id = plato.bloqueEn(e.offsetX, e.offsetY);
    espera = window.setTimeout(() => plato.apretar(id), 70);
  });

  lienzo.addEventListener("pointermove", (e) => {
    const antes = dedos.get(e.pointerId);
    if (!antes) {
      if (e.pointerType === "mouse") plato.senalar(plato.bloqueEn(e.offsetX, e.offsetY));
      return;
    }
    const dx = e.clientX - antes.x;
    recorrido += Math.abs(dx) + Math.abs(e.clientY - antes.y);
    dedos.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinza) {
      const ahora = medirPinza();
      // Si ya se levantó un dedo, el que queda no gira ni mueve nada.
      if (ahora) {
        plato.acercar(ahora.separacion / pinza.separacion, pinza, ahora);
        pinza = ahora;
      }
      return;
    }
    if (recorrido < TOLERANCIA_TOQUE) return;

    window.clearTimeout(espera);
    plato.apretar(null);
    const ms = Math.max(1, e.timeStamp - ultimoMovimiento);
    ultimoMovimiento = e.timeStamp;
    velocidad = velocidad * 0.55 + (dx / ms) * 1000 * 0.45;
    girando = true;
    plato.arrastrar(dx);
  });

  const levantar = (e: PointerEvent) => {
    if (!dedos.delete(e.pointerId)) return;
    window.clearTimeout(espera);
    if (dedos.size > 0) return;
    if (pinza) {
      pinza = null;
      plato.fijarZoom();
      return;
    }
    if (girando) {
      girando = false;
      // Si el dedo se detuvo antes de levantarse, el plato no sale disparado.
      plato.soltar(e.timeStamp - ultimoMovimiento > 90 ? 0 : velocidad);
      return;
    }
    // `pointercancel` llega cuando el navegador decide que era un desplazamiento de la página.
    const id = e.type === "pointerup" ? plato.bloqueEn(e.offsetX, e.offsetY) : null;
    plato.apretar(id);
    window.setTimeout(() => {
      plato.apretar(null);
      if (id) plato.elegir(id);
    }, 120);
  };
  lienzo.addEventListener("pointerup", levantar);
  lienzo.addEventListener("pointercancel", levantar);
  lienzo.addEventListener("pointerleave", () => {
    plato.senalar(null);
    ruedaGastada = 0;
  });

  lienzo.addEventListener(
    "wheel",
    (e) => {
      if (e.ctrlKey) {
        // Así llega el pellizco del panel táctil de un notebook.
        e.preventDefault();
        const punto = { x: e.offsetX, y: e.offsetY };
        plato.acercar(Math.exp(-Math.max(-40, Math.min(40, e.deltaY)) * 0.012), punto, punto);
        window.clearTimeout(finDeZoom);
        finDeZoom = window.setTimeout(() => plato.fijarZoom(), 160);
        return;
      }
      const { giro, gastado } = usarRueda(
        { deltaX: e.deltaX, deltaY: e.deltaY, paginaArriba: window.scrollY <= 2 },
        ruedaGastada,
      );
      ruedaGastada = gastado;
      if (giro === 0) return;
      e.preventDefault();
      plato.rodar(giro);
    },
    { passive: false },
  );
}
