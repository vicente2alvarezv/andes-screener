import {
  Color,
  DirectionalLight,
  HemisphereLight,
  LinearSRGBColorSpace,
  Mesh,
  MeshLambertMaterial,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  Raycaster,
  Scene,
  ShadowMaterial,
  SRGBColorSpace,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";
import { MERCADO_IDS, FUTUROS, type SeccionId } from "@/config/mercados";
import {
  disponer,
  escalaAltura,
  medidasPlato,
  type Celda,
  type Disposicion,
} from "@/lib/relieve/disposicion";
import { ALTURA_PLANA, alturaBloque, colorBloque, mezclar, type Rgb } from "@/lib/relieve/escala";
import type { Escena, PiezaEscena } from "@/lib/relieve/escena";
import {
  avanzarResorte,
  CUARTO,
  cuartoDe,
  limitar,
  paradaAlSoltar,
  paradaCercana,
  type Cuarto,
} from "@/lib/relieve/giro";
import type { Medir, Torre } from "@/lib/relieve/rotulos";
import { conectarGestos, type PlatoInteractivo } from "./gestos";
import { Laminas } from "./laminas";
import { crearPared, crearPrisma, crearTapa, descartar, type MallaBloque } from "./maqueta";
import { crearMedidor, type Lamina, type Tema } from "./pintor";

/** El lugar de la página donde va el plato. */
export interface Anfitrion {
  contenedor: HTMLElement;
  /** Controles que flotan sobre el plato: el espacio entre los dos queda libre para él. */
  arriba: HTMLElement;
  abajo: HTMLElement;
  alElegir: (id: string) => void;
}

interface Bloque {
  clave: string;
  pieza: PiezaEscena;
  malla: MallaBloque;
  /** Centro definitivo en la escena. */
  x: number;
  z: number;
  altura: number;
  /** Desde dónde viaja hasta su lugar, y hasta qué altura. */
  viaje: {
    x: number;
    z: number;
    escalaX: number;
    escalaZ: number;
    altura: number;
    hasta: number;
    inicio: number;
    duracion: number;
    listo: boolean;
  };
  apretado: boolean;
  presion: number;
  senalado: boolean;
  realce: number;
  /** Momento en que lo recorre la ola que avisa que se puede tocar. */
  ola: number;
  pared: Color;
}

interface Saliente {
  malla: MallaBloque;
  altura: number;
  inicio: number;
}

/** Dónde está la cámara: a qué distancia, cuánto mira desde arriba y cuánto corre la imagen (px). */
interface Vista {
  distancia: number;
  inclinacion: number;
  dx: number;
  dy: number;
}

interface Caja {
  x: number;
  y: number;
  ancho: number;
  alto: number;
}

/** Campo visual angosto, en grados: la maqueta se ve casi sin deformación de perspectiva. */
const CAMPO_VISUAL = 24;
const ANCHO_CELULAR = 760;
const ORDEN_SECCIONES: readonly SeccionId[] = [...MERCADO_IDS, FUTUROS.id];

/** Fracción del camino que recorre en `ms` algo que se acerca a su destino con constante `tau`. */
const acercar = (ms: number, tau: number) => 1 - Math.exp(-ms / tau);
const frenado = (t: number) => 1 - Math.pow(1 - limitar(t, 0, 1), 4);

const aColor = (rgb: Rgb) =>
  new Color().setRGB(rgb[0] / 255, rgb[1] / 255, rgb[2] / 255, SRGBColorSpace);

/** Lee un token de color del sitio (oklch, hex…) como RGB. */
function leerToken(contenedor: HTMLElement, token: string): Rgb {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  const lapiz = canvas.getContext("2d", { willReadFrequently: true })!;
  lapiz.fillStyle = getComputedStyle(contenedor).getPropertyValue(token);
  lapiz.fillRect(0, 0, 1, 1);
  const [r = 0, g = 0, b = 0] = lapiz.getImageData(0, 0, 1, 1).data;
  return [r, g, b];
}

function leerTema(contenedor: HTMLElement): Tema & { cantoRgb: Rgb } {
  const superficie = leerToken(contenedor, "--surface-3");
  const texto = leerToken(contenedor, "--text");
  const css = (rgb: Rgb) => `rgb(${rgb.join(" ")})`;
  const cantoRgb = mezclar(superficie, texto, 0.22);
  return {
    base: css(mezclar(superficie, texto, 0.03)),
    canto: css(cantoRgb),
    cantoRgb,
    texto: css(texto),
    sombra: document.documentElement.dataset.theme === "light" ? 0.2 : 0.42,
  };
}

/**
 * El mapa de calor como una maqueta sobre un plato que gira. Recibe qué mostrar (`Escena`) y anima desde
 * lo que había hasta lo nuevo. Dibuja solo cuando algo se mueve.
 */
export class MotorRelieve implements PlatoInteractivo {
  private readonly lienzo = document.createElement("canvas");
  private readonly render: WebGLRenderer;
  private readonly escena3d = new Scene();
  private readonly camara = new PerspectiveCamera(CAMPO_VISUAL, 1, 1, 400);
  /** Cámara de ensayo: calcula el encuadre sin mover la de verdad. */
  private readonly ensayo = new PerspectiveCamera(CAMPO_VISUAL, 1, 1, 400);
  private readonly sol = new DirectionalLight(
    new Color().setHex(0xfff1dc, LinearSRGBColorSpace),
    0.78 * Math.PI,
  );
  private readonly suelo = new Mesh(new PlaneGeometry(200, 200), new ShadowMaterial());
  private readonly laminas: Laminas;
  private readonly rayo = new Raycaster();
  private readonly movimientoReducido = matchMedia("(prefers-reduced-motion: reduce)");

  private anfitrion: Anfitrion | null = null;
  private ancho = 1;
  private alto = 1;
  private zonaLibre: Caja | null = null;
  private tema: ReturnType<typeof leerTema> | null = null;
  private familia = "sans-serif";
  private medir: Medir = (texto) => texto.length * 0.55;

  /** Lo último que pidió la página; espera aquí si el plato todavía no está montado. */
  private pedida: Escena | null = null;
  private montado = false;
  private escena: Escena | null = null;
  private plato = { ancho: 10, alto: 8 };
  private disposicion: Disposicion = { celdas: [], sectores: [] };
  private torres: (Torre & { pieza: PiezaEscena })[] = [];
  private factorAltura = 1;
  private alturaMaxima = 1;
  private base: MallaBloque | null = null;
  private bloques: Bloque[] = [];
  private salientes: Saliente[] = [];

  private readonly giro = { angulo: 0, destino: 0, velocidad: 0, enMano: false };
  private vista: Vista = { distancia: 60, inclinacion: 0.2, dx: 0, dy: 0 };
  private cuarto: Cuarto = 0;
  /** Cuánto mide un píxel de pantalla en unidades del plato. */
  private px = 0.024;

  private pedido = 0;
  private cuadroAnterior = 0;
  private visible = true;
  private reacomodo = 0;
  private finDeRueda = 0;
  private nitidez = 2;
  private fluidez = { vistos: 0, lentos: 0, etapa: 0 };

  private readonly alCambiarTamano = new ResizeObserver(() => this.medirPantalla());
  private readonly alCambiarVisibilidad = new IntersectionObserver(([entrada]) => {
    this.visible = entrada?.isIntersecting ?? true;
    this.despertar();
  });
  private readonly alCambiarTema = new MutationObserver(() => this.aplicarTema());

  /** Lanza un error si el navegador no puede dibujar en 3D. */
  constructor() {
    this.render = new WebGLRenderer({
      canvas: this.lienzo,
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
    });
    this.render.shadowMap.enabled = true;
    this.render.shadowMap.type = PCFShadowMap;
    this.laminas = new Laminas(
      {
        maximo: this.render.capabilities.maxTextureSize,
        anisotropia: Math.min(8, this.render.capabilities.getMaxAnisotropy()),
      },
      (tapas, piso) => {
        for (const b of this.bloques) b.malla.material[0].map = tapas;
        if (this.base) this.base.material[0].map = piso;
      },
    );

    const cielo = new Color().setHex(0xe4ecf4, LinearSRGBColorSpace);
    const reflejo = new Color().setHex(0x30373f, LinearSRGBColorSpace);
    this.escena3d.add(new HemisphereLight(cielo, reflejo, 0.74 * Math.PI));

    this.sol.castShadow = true;
    this.sol.shadow.radius = 2.5;
    this.sol.shadow.bias = -0.0008;
    this.sol.shadow.normalBias = 0.03;
    this.escena3d.add(this.sol);

    this.suelo.rotation.x = -CUARTO;
    this.suelo.position.y = -0.42;
    this.suelo.receiveShadow = true;
    this.escena3d.add(this.suelo);

    Object.assign(this.lienzo.style, {
      position: "absolute",
      inset: "0",
      width: "100%",
      height: "100%",
      touchAction: "pan-y",
      cursor: "grab",
    });
    this.lienzo.setAttribute("aria-hidden", "true");
    this.lienzo.addEventListener("webglcontextrestored", () => this.despertar());
    conectarGestos(this.lienzo, this);
  }

  // ---------------------------------------------------------------- Vida

  /** Pone el plato en un lugar de la página. Si ya estaba en otro, se muda con todo lo que muestra. */
  async montar(anfitrion: Anfitrion): Promise<void> {
    this.anfitrion = anfitrion;
    this.montado = false;
    anfitrion.contenedor.append(this.lienzo);
    this.familia = getComputedStyle(anfitrion.contenedor).fontFamily;
    await Promise.all([600, 500].map((p) => document.fonts.load(`${p} 20px ${this.familia}`)));
    if (this.anfitrion !== anfitrion) return;

    this.medir = crearMedidor(this.familia);
    this.tema = leerTema(anfitrion.contenedor);
    this.suelo.material.opacity = this.tema.sombra;
    this.visible = true;
    this.alCambiarTamano.disconnect();
    for (const elemento of [anfitrion.contenedor, anfitrion.arriba, anfitrion.abajo]) {
      this.alCambiarTamano.observe(elemento);
    }
    this.alCambiarVisibilidad.disconnect();
    this.alCambiarVisibilidad.observe(anfitrion.contenedor);
    this.alCambiarTema.observe(document.documentElement, { attributeFilter: ["data-theme"] });
    this.montado = true;
    this.medirPantalla();
    if (this.pedida) this.aplicar(this.pedida);
  }

  /** Lo deja en pausa, sin soltar lo que muestra: otra página puede volver a montarlo. */
  desmontar(contenedor: HTMLElement): void {
    if (this.anfitrion?.contenedor !== contenedor) return;
    this.anfitrion = null;
    this.montado = false;
    this.pedida = null;
    this.alCambiarTamano.disconnect();
    this.alCambiarVisibilidad.disconnect();
    this.alCambiarTema.disconnect();
    window.clearTimeout(this.reacomodo);
    cancelAnimationFrame(this.pedido);
    this.pedido = 0;
  }

  /** Libera la memoria de la tarjeta gráfica. Después de esto el motor no se puede usar. */
  liberar(): void {
    if (this.anfitrion) this.desmontar(this.anfitrion.contenedor);
    for (const { malla } of [...this.bloques, ...this.salientes]) descartar(malla);
    if (this.base) descartar(this.base);
    this.laminas.liberar();
    this.render.dispose();
    this.lienzo.remove();
  }

  // ------------------------------------------------------- Qué se muestra

  mostrar(escena: Escena): void {
    this.pedida = escena;
    if (this.montado) this.aplicar(escena);
  }

  private aplicar(escena: Escena): void {
    const previa = this.escena;
    this.escena = escena;
    if (!previa || !this.base) {
      this.armar();
      this.entrar();
      return;
    }
    if (previa.seccion !== escena.seccion) {
      // Cambiar de mercado da media vuelta, como un escenario giratorio.
      const sentido = Math.sign(
        ORDEN_SECCIONES.indexOf(escena.seccion) - ORDEN_SECCIONES.indexOf(previa.seccion),
      );
      const enMediaVuelta = this.giro.destino + sentido * Math.PI;
      this.giro.destino = paradaCercana(enMediaVuelta, this.desvio);
      this.armar();
      return;
    }
    if (previa.grupo !== escena.grupo) {
      // Entrar o salir de un sector cambia la punta que queda abajo.
      const derecho = Math.round(this.giro.destino / CUARTO) * CUARTO;
      if (!escena.plano) this.giro.destino = 2 * derecho - this.giro.destino;
      this.armar();
      return;
    }
    if (this.cambioLaDisposicion(previa, escena)) {
      this.armar();
      return;
    }
    if (previa.plano !== escena.plano) {
      this.giro.destino = paradaCercana(this.giro.destino, this.desvio);
    }
    this.actualizar();
  }

  /** Da un paso de giro, para quien prefiere un botón o las flechas del teclado. */
  girar(direccion: 1 | -1): void {
    const { destino } = this.giro;
    this.giro.destino = paradaCercana(destino + direccion * 0.2, this.desvio, direccion);
    this.despertar();
  }

  /** Otras empresas o tamaños muy distintos: hay que repartir el plato de nuevo. */
  private cambioLaDisposicion(previa: Escena, nueva: Escena): boolean {
    if (previa.piezas.length !== nueva.piezas.length) return true;
    return nueva.piezas.some((pieza, i) => {
      const antes = previa.piezas[i]!;
      return pieza.id !== antes.id || Math.abs(pieza.peso / antes.peso - 1) > 0.1;
    });
  }

  // --------------------------------------------------------------- Maqueta

  private get celular(): boolean {
    return this.ancho <= ANCHO_CELULAR;
  }

  private get inclinacion(): number {
    if (this.escena?.plano) return 0.015;
    return this.celular ? 0.52 : 0.72;
  }

  /** Cuánto se aparta el plato de quedar derecho: lo justo para ver una punta abajo. */
  private get desvio(): number {
    if (this.escena?.plano) return 0;
    return this.celular ? 0.13 : 0.17;
  }

  private alturaDe(pieza: PiezaEscena): number {
    return this.escena?.plano ? ALTURA_PLANA : alturaBloque(pieza.proporcion) * this.factorAltura;
  }

  /** Reparte el plato de nuevo. Los bloques que siguen viajan a su nuevo lugar; los demás se hunden. */
  private armar(): void {
    const escena = this.escena;
    if (!escena) return;
    const ahora = performance.now();
    const anteriores = new Map(this.bloques.map((b) => [b.clave, b]));
    const texturaAnterior = this.laminas.texturas?.tapas ?? null;

    window.clearTimeout(this.reacomodo);
    const zona = this.zona();
    this.plato = medidasPlato(zona, this.inclinacion, this.celular);
    const { ancho, alto } = this.plato;
    this.disposicion = disponer(escena.piezas, ancho, alto, escena.grupo);
    this.factorAltura = escalaAltura(ancho, alto, this.disposicion.celdas.length);
    this.medirTorres();
    this.cuarto = cuartoDe(this.giro.destino);
    this.px = this.unidadesPorPixel(this.encuadre(this.cuarto * CUARTO + this.desvio).distancia);

    const { liberarAnterior } = this.laminas.poner(this.lamina());
    window.setTimeout(liberarAnterior, 800);
    this.ponerBase();

    this.bloques = this.torres.map(({ celda, pieza }) => {
      const clave = `${escena.seccion}:${pieza.id}`;
      const bloque = this.levantar(clave, celda as Celda, pieza, anteriores.get(clave), ahora);
      anteriores.delete(clave);
      return bloque;
    });
    for (const { malla, altura } of anteriores.values()) {
      // Se van con sus textos de antes, sin participar en el fundido de los nuevos.
      malla.material[0].dispose();
      malla.material[0] = crearTapa(texturaAnterior, {
        siguiente: { value: null },
        avance: { value: 0 },
      });
      this.salientes.push({ malla, altura, inicio: ahora });
    }

    const radio = Math.hypot(ancho, alto) / 2 + 1.5;
    const foco = this.sol.shadow.camera;
    Object.assign(foco, { left: -radio, right: radio, top: radio, bottom: -radio });
    Object.assign(foco, { near: 1, far: 60 });
    foco.updateProjectionMatrix();
    this.avisarQueSeTocan(1150);
    this.despertar();
  }

  /** Mismos bloques con otros valores: se funden los colores y se mueven las alturas. */
  private actualizar(): void {
    const piezas = new Map(this.escena?.piezas.map((p) => [p.id, p]));
    const ahora = performance.now();
    for (const b of this.bloques) b.pieza = piezas.get(b.pieza.id) ?? b.pieza;
    this.medirTorres();
    for (const b of this.bloques) {
      Object.assign(b.viaje, {
        x: b.x,
        z: b.z,
        escalaX: 1,
        escalaZ: 1,
        altura: b.altura,
        hasta: this.alturaDe(b.pieza),
        inicio: ahora + (b.x + this.plato.ancho / 2) * 22,
        duracion: 800,
        listo: false,
      });
      b.pared = this.colorPared(b.pieza);
    }
    this.repintar(420);
  }

  private medirTorres(): void {
    const piezas = new Map(this.escena?.piezas.map((p) => [p.id, p]));
    this.torres = this.disposicion.celdas.flatMap((celda) => {
      const pieza = piezas.get(celda.id);
      return pieza ? [{ celda, pieza, altura: this.alturaDe(pieza) }] : [];
    });
    this.alturaMaxima = Math.max(...this.torres.map((t) => t.altura), ALTURA_PLANA);
  }

  private colorPared(pieza: PiezaEscena): Color {
    return aColor(colorBloque(pieza.proporcion)).multiplyScalar(0.95);
  }

  private levantar(
    clave: string,
    celda: Celda,
    pieza: PiezaEscena,
    anterior: Bloque | undefined,
    ahora: number,
  ): Bloque {
    const { ancho, alto } = this.plato;
    const holgura = Math.min(0.035, celda.ancho * 0.08);
    const prisma = crearPrisma(celda, alto, { holgura, radio: 0.08, altura: 1 });
    const tapa = crearTapa(this.laminas.texturas!.tapas, this.laminas.tapas);
    const malla: MallaBloque = new Mesh(prisma, [tapa, crearPared()]);
    malla.castShadow = malla.receiveShadow = true;
    this.escena3d.add(malla);

    const x = celda.x + celda.ancho / 2 - ancho / 2;
    const z = celda.y + celda.alto / 2 - alto / 2;
    const pared = this.colorPared(pieza);
    const hasta = this.alturaDe(pieza);
    const desde = anterior?.malla;
    // Los nuevos salen del centro hacia afuera; los que ya estaban, todos a la vez.
    const demora = desde || this.movimientoReducido.matches ? 0 : 130 + Math.hypot(x, z) * 38;
    const viaje = {
      x: desde?.position.x ?? x,
      z: desde?.position.z ?? z,
      escalaX: anterior ? (anterior.malla.userData.ancho * desde!.scale.x) / celda.ancho : 0.92,
      escalaZ: anterior ? (anterior.malla.userData.alto * desde!.scale.z) / celda.alto : 0.92,
      altura: anterior?.altura ?? 0.03,
      hasta,
      inicio: ahora + demora,
      duracion: 860,
      listo: false,
    };
    malla.userData = { ancho: celda.ancho, alto: celda.alto, id: pieza.id };
    malla.material[1].color.copy(desde ? desde.material[1].color : pared);
    if (desde) descartar(desde);

    const bloque: Bloque = {
      clave,
      pieza,
      malla,
      x,
      z,
      altura: viaje.altura,
      viaje,
      apretado: false,
      presion: 0,
      senalado: false,
      realce: 0,
      ola: 0,
      pared,
    };
    this.ubicarBloque(bloque, 0);
    return bloque;
  }

  private ubicarBloque({ malla, x, z, viaje }: Bloque, avance: number): void {
    malla.position.x = viaje.x + (x - viaje.x) * avance;
    malla.position.z = viaje.z + (z - viaje.z) * avance;
    malla.scale.x = viaje.escalaX + (1 - viaje.escalaX) * avance;
    malla.scale.z = viaje.escalaZ + (1 - viaje.escalaZ) * avance;
  }

  private ponerBase(): void {
    if (this.base) descartar(this.base);
    const { ancho, alto } = this.plato;
    const prisma = crearPrisma({ x: 0, y: 0, ancho, alto }, alto, {
      holgura: 0,
      radio: 0.5,
      altura: 0.36,
    });
    const canto = new MeshLambertMaterial({ color: aColor(this.tema!.cantoRgb) });
    this.base = new Mesh(prisma, [
      crearTapa(this.laminas.texturas!.piso, this.laminas.piso),
      canto,
    ]);
    this.base.position.y = -0.37;
    this.base.castShadow = this.base.receiveShadow = true;
    this.escena3d.add(this.base);
  }

  private aplicarTema(): void {
    if (!this.anfitrion) return;
    this.tema = leerTema(this.anfitrion.contenedor);
    this.suelo.material.opacity = this.tema.sombra;
    this.base?.material[1].color.copy(aColor(this.tema.cantoRgb));
    this.repintar(200);
  }

  // ---------------------------------------------------------------- Textos

  private lamina(): Lamina {
    return {
      ...this.plato,
      sectores: this.disposicion.sectores,
      torres: this.torres,
      mirada: { cuarto: this.cuarto, tangente: Math.tan(this.inclinacion), px: this.px },
      celular: this.celular,
      verPieza: this.escena?.grupo ? this.escena.verPieza : null,
      tema: this.tema!,
      familia: this.familia,
      medir: this.medir,
    };
  }

  private repintar(duracion: number): void {
    if (!this.base) return;
    const ms = this.movimientoReducido.matches ? 1 : duracion;
    this.laminas.fundir(this.lamina(), performance.now(), ms);
    this.despertar();
  }

  /** Al pasar a otro cuarto de vuelta, los textos se reorientan para quedar de frente. */
  private orientar(): void {
    const { enMano, angulo, destino } = this.giro;
    const referencia = enMano ? angulo : destino;
    const nuevo = cuartoDe(referencia);
    if (nuevo === this.cuarto) return;
    // Margen para no cambiar de ida y vuelta justo en el borde entre dos cuartos.
    const vueltas = referencia / CUARTO;
    if (enMano && Math.abs(vueltas - Math.round(vueltas)) > 0.42) return;
    this.cuarto = nuevo;
    this.px = this.unidadesPorPixel(this.encuadre(nuevo * CUARTO + this.desvio).distancia);
    this.repintar(260);
  }

  // ---------------------------------------------------------------- Cámara

  private unidadesPorPixel(distancia: number): number {
    return (2 * distancia * Math.tan((CAMPO_VISUAL * Math.PI) / 360)) / this.alto;
  }

  /** Espacio que dejan libre los controles, en px del escenario. */
  private zona(): Caja {
    if (this.zonaLibre) return this.zonaLibre;
    const { contenedor, arriba, abajo } = this.anfitrion!;
    const marco = contenedor.getBoundingClientRect();
    const margen = this.celular ? 8 : 20;
    const y = arriba.getBoundingClientRect().bottom - marco.top + 10;
    const fin = abajo.getBoundingClientRect().top - marco.top - 10;
    this.zonaLibre = {
      x: margen,
      y,
      ancho: Math.max(120, this.ancho - 2 * margen),
      alto: Math.max(120, fin - y),
    };
    return this.zonaLibre;
  }

  private ubicarCamara(camara: PerspectiveCamera, vista: Vista, angulo: number): void {
    const { distancia, inclinacion } = vista;
    const radio = distancia * Math.sin(inclinacion);
    camara.position.set(
      radio * Math.sin(angulo),
      distancia * Math.cos(inclinacion),
      radio * Math.cos(angulo),
    );
    camara.lookAt(0, 0, 0);
    camara.updateMatrixWorld();
  }

  /** Rectángulo de pantalla que ocupa el plato visto por la cámara de ensayo. */
  private cajaEnPantalla(): Caja {
    const punto = new Vector3();
    const xs: number[] = [];
    const ys: number[] = [];
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        for (const y of [-0.3, this.alturaMaxima * 0.8]) {
          punto.set((sx * this.plato.ancho) / 2, y, (sz * this.plato.alto) / 2);
          punto.project(this.ensayo);
          xs.push(((punto.x + 1) / 2) * this.ancho);
          ys.push(((1 - punto.y) / 2) * this.alto);
        }
      }
    }
    const x = Math.min(...xs);
    const y = Math.min(...ys);
    return { x, y, ancho: Math.max(...xs) - x, alto: Math.max(...ys) - y };
  }

  /** Dónde poner la cámara para que el plato quepa en el espacio libre, en cualquier ángulo. */
  private encuadre(angulo: number): Vista {
    const zona = this.zona();
    const vista: Vista = { ...this.vista, inclinacion: this.inclinacion };
    let caja = zona;
    for (let i = 0; i < 9; i++) {
      this.ubicarCamara(this.ensayo, vista, angulo);
      caja = this.cajaEnPantalla();
      const factor = Math.max(caja.ancho / zona.ancho, caja.alto / zona.alto);
      vista.distancia *= factor;
      if (Math.abs(factor - 1) < 0.003) break;
    }
    vista.dx = caja.x + caja.ancho / 2 - (zona.x + zona.ancho / 2);
    vista.dy = caja.y + caja.alto / 2 - (zona.y + zona.alto / 2);
    return vista;
  }

  private medirPantalla(): void {
    if (!this.anfitrion || !this.montado) return;
    const { clientWidth: ancho, clientHeight: alto } = this.anfitrion.contenedor;
    if (ancho === 0 || alto === 0) return;
    const antes = this.zonaLibre;
    this.zonaLibre = null;
    if (ancho !== this.ancho || alto !== this.alto) {
      this.ancho = ancho;
      this.alto = alto;
      this.aplicarNitidez();
      for (const camara of [this.camara, this.ensayo]) {
        camara.aspect = ancho / alto;
        camara.updateProjectionMatrix();
      }
      const mapa = this.celular ? 1024 : 2048;
      if (this.sol.shadow.mapSize.x !== mapa) {
        this.sol.shadow.mapSize.setScalar(mapa);
        this.sol.shadow.map?.dispose();
        this.sol.shadow.map = null;
      }
    }
    const zona = this.zona();
    const cambio =
      !antes || Math.abs(zona.ancho - antes.ancho) > 2 || Math.abs(zona.alto - antes.alto) > 40;
    if (this.base && cambio) {
      window.clearTimeout(this.reacomodo);
      this.reacomodo = window.setTimeout(() => this.armar(), 160);
    }
    if (this.base) this.dibujar();
    this.despertar();
  }

  private aplicarNitidez(): void {
    this.render.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.nitidez));
    this.render.setSize(this.ancho, this.alto, false);
  }

  /** Si el equipo no alcanza a dibujar fluido, baja la nitidez antes que la velocidad. Si no ayuda, la devuelve. */
  private vigilarFluidez(ms: number): void {
    const f = this.fluidez;
    if (f.etapa > 1 || ms > 150) return;
    f.vistos++;
    if (ms > 22) f.lentos++;
    if (f.vistos < 45) return;
    const lento = f.lentos > 30;
    f.vistos = f.lentos = 0;
    if (f.etapa === 0 && !lento) return;
    f.etapa++;
    this.nitidez = f.etapa === 1 ? 1.4 : lento ? 2 : 1.4;
    this.aplicarNitidez();
  }

  // ------------------------------------------------------------- Animación

  /** El plato entra girando mientras se levantan los bloques. */
  private entrar(): void {
    this.giro.destino = -this.desvio;
    this.vista = { ...this.encuadre(this.giro.destino), inclinacion: 0.2 };
    this.vista.distancia *= 1.25;
    this.giro.angulo = this.giro.destino - (this.movimientoReducido.matches ? 0 : 2.7);
    this.giro.velocidad = 0;
  }

  private despertar(): void {
    if (this.pedido || !this.montado || !this.visible) return;
    this.pedido = requestAnimationFrame(this.cuadro);
  }

  private readonly cuadro = (ahora: number): void => {
    this.pedido = 0;
    if (!this.base || !this.montado) return;
    // Tras una pausa, el primer cuadro no cuenta el tiempo que el plato estuvo quieto.
    const ms = this.cuadroAnterior ? Math.min(400, ahora - this.cuadroAnterior) : 16;
    this.cuadroAnterior = ahora;
    const sigue = this.avanzar(ahora, ms);
    this.dibujar();
    if (sigue) {
      this.vigilarFluidez(ms);
      this.despertar();
    } else {
      this.cuadroAnterior = 0;
    }
  };

  /** Avanza todo un cuadro. Devuelve `true` mientras algo se siga moviendo. */
  private avanzar(ahora: number, ms: number): boolean {
    const girando = this.avanzarGiro(ms);
    this.orientar();
    const movimientos = [
      girando,
      this.avanzarCamara(ms, girando),
      this.laminas.avanzar(ahora),
      ...this.bloques.map((b) => this.avanzarBloque(b, ahora, ms)),
    ];
    this.salientes = this.salientes.filter((s) => this.hundir(s, ahora));
    return movimientos.includes(true) || this.salientes.length > 0;
  }

  private avanzarGiro(ms: number): boolean {
    const g = this.giro;
    const falta = g.angulo - g.destino;
    if (Math.abs(falta) < 0.0004 && Math.abs(g.velocidad) < 0.002) {
      g.angulo = g.destino;
      g.velocidad = 0;
      return g.enMano;
    }
    if (g.enMano) g.angulo -= falta * acercar(ms, 24);
    else if (this.movimientoReducido.matches) Object.assign(g, { angulo: g.destino, velocidad: 0 });
    else Object.assign(g, avanzarResorte(g, g.destino, ms / 1000));
    return true;
  }

  private avanzarCamara(ms: number, girando: boolean): boolean {
    const meta = this.encuadre(this.giro.angulo);
    const paso = this.movimientoReducido.matches ? 1 : acercar(ms, 165);
    const pasoAlGirar = girando ? acercar(ms, 70) : paso;
    let sigue = false;
    for (const eje of ["distancia", "inclinacion", "dx", "dy"] as const) {
      const falta = meta[eje] - this.vista[eje];
      if (Math.abs(falta) <= (eje === "dx" || eje === "dy" ? 0.2 : 0.0006)) continue;
      this.vista[eje] += falta * (eje === "inclinacion" ? paso : pasoAlGirar);
      sigue = true;
    }
    return sigue;
  }

  private avanzarBloque(b: Bloque, ahora: number, ms: number): boolean {
    const { viaje, malla } = b;
    const [tapa, pared] = malla.material;
    let sigue = false;

    if (!viaje.listo) {
      const t = this.movimientoReducido.matches ? 1 : (ahora - viaje.inicio) / viaje.duracion;
      const avance = frenado(t);
      this.ubicarBloque(b, avance);
      b.altura = viaje.altura + (viaje.hasta - viaje.altura) * avance;
      viaje.listo = t >= 1;
      sigue = true;
    }

    let presion = b.apretado ? 1 : 0;
    if (b.ola) {
      const t = (ahora - b.ola) / 340;
      if (t >= 1) b.ola = 0;
      else if (t > 0) presion = Math.max(presion, Math.sin(t * Math.PI) * 0.6);
      sigue = true;
    }
    if (Math.abs(presion - b.presion) > 0.004) {
      b.presion += (presion - b.presion) * acercar(ms, 32);
      sigue = true;
    }
    const realce = b.senalado ? 1 : 0;
    if (Math.abs(realce - b.realce) > 0.004) {
      b.realce += (realce - b.realce) * acercar(ms, 70);
      sigue = true;
    }
    const diferencia =
      Math.abs(pared.color.r - b.pared.r) +
      Math.abs(pared.color.g - b.pared.g) +
      Math.abs(pared.color.b - b.pared.b);
    if (diferencia > 0.004) {
      pared.color.lerp(b.pared, acercar(ms, 160));
      sigue = true;
    }

    malla.position.y = b.realce * 0.13;
    malla.scale.y = Math.max(0.03, b.altura - b.presion * Math.min(0.3, b.altura * 0.55));
    tapa.color.setScalar(1 + b.presion * 0.28 + b.realce * 0.3);
    return sigue;
  }

  private hundir({ malla, altura, inicio }: Saliente, ahora: number): boolean {
    const avance = this.movimientoReducido.matches ? 1 : frenado((ahora - inicio) / 420);
    if (avance >= 0.995) {
      descartar(malla);
      return false;
    }
    malla.position.y = -0.5 * avance;
    malla.scale.y = Math.max(0.02, altura * (1 - avance));
    return true;
  }

  private dibujar(): void {
    const { angulo } = this.giro;
    this.ubicarCamara(this.camara, this.vista, angulo);
    const { dx, dy } = this.vista;
    this.camara.setViewOffset(this.ancho, this.alto, dx, dy, this.ancho, this.alto);
    // La luz se queda con quien mira: así se siente que gira el plato y no la cámara.
    const seno = Math.sin(angulo);
    const coseno = Math.cos(angulo);
    this.sol.position.set(-9 * coseno + 4 * seno, 22, 9 * seno + 4 * coseno);
    this.render.render(this.escena3d, this.camara);
  }

  /** Una ola corta recorre los bloques: avisa que se pueden apretar. */
  private avisarQueSeTocan(demora: number): void {
    if (this.movimientoReducido.matches) return;
    const inicio = performance.now() + demora;
    const { ancho, alto } = this.plato;
    for (const b of this.bloques) b.ola = inicio + (b.x + ancho / 2 + b.z + alto / 2) * 42;
  }

  // ----------------------------------------------------------------- Dedos

  bloqueEn(x: number, y: number): string | null {
    const punto = new Vector2((x / this.ancho) * 2 - 1, 1 - (y / this.alto) * 2);
    this.rayo.setFromCamera(punto, this.camara);
    const tocado = this.rayo.intersectObjects(
      this.bloques.map((b) => b.malla),
      false,
    )[0];
    if (tocado) return tocado.object.userData.id as string;

    // Tocar el nombre de un sector, en el piso, vale como tocar el sector.
    const piso = this.base && this.rayo.intersectObject(this.base, false)[0];
    if (!piso) return null;
    const px = piso.point.x + this.plato.ancho / 2;
    const py = piso.point.z + this.plato.alto / 2;
    const sector = this.disposicion.sectores.find(
      (s) => px >= s.x && px <= s.x + s.ancho && py >= s.y && py <= s.y + s.alto,
    );
    return this.bloques.find((b) => b.pieza.grupo === sector?.nombre)?.pieza.id ?? null;
  }

  /** Con el mercado completo se aprieta el sector entero; dentro de un sector, una sola empresa. */
  private zonaDe(id: string | null): Set<Bloque> {
    const bloque = this.bloques.find((b) => b.pieza.id === id);
    if (!bloque) return new Set();
    if (this.escena?.grupo) return new Set([bloque]);
    return new Set(this.bloques.filter((b) => b.pieza.grupo === bloque.pieza.grupo));
  }

  apretar(id: string | null): void {
    const zona = this.zonaDe(id);
    for (const b of this.bloques) b.apretado = zona.has(b);
    this.despertar();
  }

  senalar(id: string | null): void {
    const zona = this.zonaDe(id);
    for (const b of this.bloques) b.senalado = zona.has(b);
    this.lienzo.style.cursor = id ? "pointer" : "grab";
    this.despertar();
  }

  elegir(id: string): void {
    this.anfitrion?.alElegir(id);
  }

  /** Radianes por píxel: el borde del plato sigue al dedo. */
  private get radianesPorPixel(): number {
    return (1.25 * this.px) / (Math.min(this.plato.ancho, this.plato.alto) / 2);
  }

  arrastrar(dx: number): void {
    if (!this.giro.enMano) {
      this.giro.enMano = true;
      this.giro.destino = this.giro.angulo;
    }
    this.giro.destino -= dx * this.radianesPorPixel;
    this.despertar();
  }

  soltar(velocidad: number): void {
    const g = this.giro;
    g.enMano = false;
    g.velocidad = -velocidad * this.radianesPorPixel;
    g.destino = paradaAlSoltar(g.angulo, g.velocidad, this.desvio);
    this.despertar();
  }

  rodar(giro: number): void {
    this.giro.destino += giro;
    window.clearTimeout(this.finDeRueda);
    this.finDeRueda = window.setTimeout(() => {
      this.giro.destino = paradaCercana(this.giro.destino, this.desvio, Math.sign(giro));
      this.despertar();
    }, 150);
    this.despertar();
  }
}
