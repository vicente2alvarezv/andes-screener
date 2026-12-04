import { usarRueda } from "@/lib/relieve/giro";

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
}

/** Movimiento desde el que un toque deja de ser un toque y pasa a ser un giro. */
const TOLERANCIA_TOQUE = 9;

/**
 * Conecta dedo, mouse y rueda con el plato. El lienzo usa `touch-action: pan-y`: deslizar hacia el lado
 * gira el plato y deslizar hacia arriba o abajo mueve la página, como siempre.
 */
export function conectarGestos(lienzo: HTMLCanvasElement, plato: PlatoInteractivo): void {
  const dedos = new Map<number, { x: number; y: number }>();
  let recorrido = 0;
  let girando = false;
  let separacion = 0;
  let velocidad = 0;
  let ultimoMovimiento = 0;
  let espera = 0;
  let ruedaGastada = 0;

  const separacionDedos = () => {
    const [a, b] = [...dedos.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  };

  lienzo.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    dedos.set(e.pointerId, { x: e.clientX, y: e.clientY });
    lienzo.setPointerCapture(e.pointerId);
    plato.senalar(null);
    window.clearTimeout(espera);
    separacion = separacionDedos();
    velocidad = 0;
    ultimoMovimiento = e.timeStamp;
    if (dedos.size > 1) {
      recorrido = TOLERANCIA_TOQUE;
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
    let dx = e.clientX - antes.x;
    recorrido += Math.abs(dx) + Math.abs(e.clientY - antes.y);
    dedos.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (recorrido < TOLERANCIA_TOQUE) return;

    window.clearTimeout(espera);
    plato.apretar(null);
    if (dedos.size === 2) {
      // Pellizcar también gira: en vez de acercarse, el plato muestra su otro lado.
      const ahora = separacionDedos();
      dx = ahora - separacion;
      separacion = ahora;
    }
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
      const { giro, gastado } = usarRueda(
        {
          deltaX: e.deltaX,
          deltaY: e.deltaY,
          pellizco: e.ctrlKey,
          paginaArriba: window.scrollY <= 2,
        },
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
