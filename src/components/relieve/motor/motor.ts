import {
  Box3,
  Color,
  DirectionalLight,
  Group,
  PCFShadowMap,
  PerspectiveCamera,
  Plane,
  Raycaster,
  Scene,
  SRGBColorSpace,
  Vector2,
  Vector3,
  WebGLRenderer,
  type Texture,
} from "three";
import type { Rectangulo } from "@/lib/calculos/heatmap";
import { MERCADO_IDS, FUTUROS, type SeccionId } from "@/config/mercados";
import {
  disponer,
  escalaAltura,
  medidasPlato,
  type Celda,
  type Disposicion,
} from "@/lib/relieve/disposicion";
import { ALTURA_PLANA, alturaBloque, colorBloque, type Rgb } from "@/lib/relieve/escala";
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
import {
  esquinaVisible,
  pellizcar,
  SIN_ZOOM,
  zoomAlGirar,
  type Punto,
  type Zoom,
} from "@/lib/relieve/zoom";
import { conectarGestos, type PlatoInteractivo } from "./gestos";
import { Laminas } from "./laminas";
import { BASE_BLOQUE, Bloques, type EstadoBloque } from "./bloques";
import { Campo } from "./campo";
import { Cuerpo } from "./cuerpo";
import { crearEstudio } from "./estudio";
import { crearMedidor, type Lamina } from "./pintor";
import { Revelado } from "./revelado";

/** El lugar de la página donde va el plato. */
export interface Anfitrion {
  contenedor: HTMLElement;
  /** Controles que flotan sobre el plato: el espacio entre los dos queda libre para él. */
  arriba: HTMLElement;
  abajo: HTMLElement;
  alElegir: (id: string) => void;
}

interface Caja3 {
  x: number;
  z: number;
  ancho: number;
  fondo: number;
  altura: number;
}

interface Bloque extends EstadoBloque {
  clave: string;
  pieza: PiezaEscena;
  /** De dónde viene y a dónde va. */
  desde: Caja3;
  hasta: Caja3;
  colorFinal: Color;
  inicio: number;
  duracion: number;
  listo: boolean;
  apretado: boolean;
  presion: number;
  senalado: boolean;
  realce: number;
  /** Momento en que lo recorre la ola que avisa que se puede tocar. */
  ola: number;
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
/** Cuántas tomas se promedian cuando el plato se queda quieto. */
const TOMAS = 48;
const ORDEN_SECCIONES: readonly SeccionId[] = [...MERCADO_IDS, FUTUROS.id];

/** Fracción del camino que recorre en `ms` algo que se acerca a su destino con constante `tau`. */
const acercar = (ms: number, tau: number) => 1 - Math.exp(-ms / tau);
const frenado = (t: number) => 1 - Math.pow(1 - limitar(t, 0, 1), 4);

const aColor = (rgb: Rgb) =>
  new Color().setRGB(rgb[0] / 255, rgb[1] / 255, rgb[2] / 255, SRGBColorSpace);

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
  private readonly sol = new DirectionalLight(0xfff4e4, 3.1);
  /** Todo lo que gira. La cámara y las luces se quedan quietas, como en un estudio. */
  private readonly mesa = new Group();
  private readonly campo = new Campo();
  private readonly laminas: Laminas;
  private readonly bloques3d: Bloques;
  private readonly cuerpo: Cuerpo;
  private readonly revelado: Revelado;
  private tomas = 0;
  private salas: { clara?: Texture; oscura?: Texture } = {};
  /** Los bloques cambiaron y falta contarle a la tarjeta gráfica. */
  private sucio = true;
  private readonly rayo = new Raycaster();
  private readonly movimientoReducido = matchMedia("(prefers-reduced-motion: reduce)");

  private anfitrion: Anfitrion | null = null;
  private ancho = 1;
  private alto = 1;
  private zonaLibre: Caja | null = null;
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
  private canto = 0.07;
  private alturaMaxima = 1;
  private armado = false;
  private bloques: Bloque[] = [];
  private salientes: Bloque[] = [];

  private readonly giro = { angulo: 0, destino: 0, velocidad: 0, enMano: false };
  private vista: Vista = { distancia: 60, inclinacion: 0.2, dx: 0, dy: 0 };
  private cuarto: Cuarto = 0;
  private zoom: Zoom = SIN_ZOOM;
  /** Ángulo del plato cuando se acercó la vista, y si ya se está alejando. */
  private anguloZoom = 0;
  private soltandoZoom = false;
  /** Se acercó con el plato aún girando: el zoom espera a que se detenga. */
  private zoomEnGiro = false;
  /** Con cuánto zoom se escribieron los textos. */
  private nivelTextos = 1;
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

  private readonly alCambiarTema = new MutationObserver(() => this.vestir());

  /** Lanza un error si el navegador no puede dibujar en 3D. */
  constructor() {
    this.render = new WebGLRenderer({
      canvas: this.lienzo,
      alpha: true,
      powerPreference: "high-performance",
    });
    this.render.shadowMap.enabled = true;
    this.render.shadowMap.type = PCFShadowMap;
    this.revelado = new Revelado(this.render);
    this.laminas = new Laminas({
      maximo: this.render.capabilities.maxTextureSize,
      anisotropia: Math.min(16, this.render.capabilities.getMaxAnisotropy()),
    });
    const uniformes = { ...this.campo.uniformes, ...this.laminas.uniformes };
    this.bloques3d = new Bloques(uniformes);
    this.cuerpo = new Cuerpo(uniformes);
    this.mesa.add(this.bloques3d.malla, this.cuerpo.grupo);
    this.escena3d.add(this.mesa, this.cuerpo.suelo);

    this.iluminar();
    this.escena3d.environmentIntensity = 1;
    this.sol.castShadow = true;
    this.sol.shadow.radius = 3;
    this.sol.shadow.bias = -0.0006;
    this.sol.shadow.normalBias = 0.02;
    this.sol.shadow.mapSize.setScalar(2048);
    this.escena3d.add(this.sol);

    Object.assign(this.lienzo.style, {
      position: "absolute",
      inset: "0",
      width: "100%",
      height: "100%",
      touchAction: "pan-y",
      cursor: "grab",
    });
    this.lienzo.setAttribute("aria-hidden", "true");
    // El teléfono puede soltar la memoria gráfica en segundo plano: los reflejos se calculan de nuevo.
    this.lienzo.addEventListener("webglcontextrestored", () => {
      this.iluminar();
      this.sucio = true;
      if (this.montado) this.armar();
    });
    conectarGestos(this.lienzo, this);
  }

  private iluminar(): void {
    for (const t of Object.values(this.salas)) t?.dispose();
    this.salas = {};
    this.escena3d.environment = this.sala(false);
    this.vestir();
  }

  private sala(clara: boolean): Texture {
    const cual = clara ? "clara" : "oscura";
    return (this.salas[cual] ??= crearEstudio(this.render, clara));
  }

  /** El metal sigue al tema del sitio; los bloques conservan sus colores. */
  private vestir(): void {
    const claro = document.documentElement.dataset.theme === "light";
    this.cuerpo.vestir(claro, this.sala(claro));
    this.tomas = 0;
    this.despertar();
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
    this.visible = true;
    this.alCambiarTamano.disconnect();
    for (const elemento of [anfitrion.contenedor, anfitrion.arriba, anfitrion.abajo]) {
      this.alCambiarTamano.observe(elemento);
    }
    this.alCambiarVisibilidad.disconnect();
    this.alCambiarVisibilidad.observe(anfitrion.contenedor);
    this.alCambiarTema.observe(document.documentElement, { attributeFilter: ["data-theme"] });
    this.vestir();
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
    for (const t of Object.values(this.salas)) t?.dispose();
    this.bloques3d.liberar();
    this.cuerpo.liberar();
    this.campo.liberar();
    this.revelado.liberar();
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
    if (!previa || !this.armado) {
      this.armar();
      this.entrar();
      return;
    }
    if (
      previa.seccion !== escena.seccion ||
      previa.grupo !== escena.grupo ||
      previa.plano !== escena.plano
    ) {
      this.soltandoZoom = true;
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
    this.zoomEnGiro = false;
    const { destino } = this.giro;
    this.giro.destino = paradaCercana(destino + direccion * 0.2, this.desvio, direccion);
    this.revisarZoom();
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
    return this.celular ? 0.56 : 0.74;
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

    window.clearTimeout(this.reacomodo);
    this.plato = medidasPlato(this.zona(), this.inclinacion, this.celular);
    const { ancho, alto } = this.plato;
    this.disposicion = disponer(escena.piezas, ancho, alto, escena.grupo, this.celular);
    this.factorAltura =
      escalaAltura(ancho, alto, this.disposicion.celdas.length) * (escena.grupo ? 0.78 : 1.08);
    this.medirTorres();
    this.cuarto = cuartoDe(this.giro.destino);
    this.px = this.unidadesPorPixel(this.encuadre(this.cuarto * CUARTO + this.desvio).distancia);

    const celdaMedia = Math.sqrt((ancho * alto) / Math.max(1, this.torres.length));
    this.canto = limitar(celdaMedia * 0.07, 0.045, 0.11);
    this.bloques3d.cantoRedondo = this.canto;
    this.laminas.poner(this.lamina());
    this.cuerpo.tallar(this.plato, this.cavidades());
    this.armado = this.sucio = true;

    this.bloques = this.torres.map(({ celda, pieza }) => {
      const clave = `${escena.seccion}:${pieza.id}`;
      const bloque = this.levantar(clave, celda as Celda, pieza, anteriores.get(clave), ahora);
      anteriores.delete(clave);
      return bloque;
    });
    for (const b of anteriores.values()) {
      const desde = { x: b.x, z: b.z, ancho: b.ancho, fondo: b.fondo, altura: b.altura };
      this.salientes.push(
        Object.assign(b, {
          desde,
          hasta: { ...desde, altura: BASE_BLOQUE + 0.02 },
          inicio: ahora,
          duracion: 420,
          listo: false,
          tinta: 0,
        }),
      );
    }

    const radio = Math.hypot(ancho, alto) / 2 + 1.2;
    const foco = this.sol.shadow.camera;
    Object.assign(foco, { left: -radio, right: radio, top: radio, bottom: -radio });
    Object.assign(foco, { near: 1, far: 60 });
    foco.updateProjectionMatrix();
    this.pintarAnillo();
    this.avisarQueSeTocan(1150);
    this.despertar();
  }

  /** El anillo de luz dice de un vistazo si lo que se ve subió o bajó. */
  private pintarAnillo(): void {
    const animo = this.escena?.animo ?? 0;
    // Casi sin cambio, o sin dato, la luz es blanca: no anuncia nada.
    const fuerza = limitar(Math.abs(animo) * 12, 0, 1);
    const tono = aColor(colorBloque(Math.sign(animo) * 0.9)).multiplyScalar(2.2);
    this.cuerpo.colorAnillo.setRGB(0.5, 0.54, 0.6).lerp(tono, fuerza * fuerza);
  }

  /** Una cavidad por sector, apenas más grande que sus bloques. */
  private cavidades(): Rectangulo[] {
    const { ancho, alto } = this.plato;
    const { sectores, celdas } = this.disposicion;
    const aire = 0.045;
    const rectangulos =
      sectores.length > 0
        ? sectores.map((s) => ({ x: s.x, y: s.y, ancho: s.ancho, alto: s.alto - s.franja }))
        : [
            {
              x: Math.min(...celdas.map((c) => c.x)),
              y: Math.min(...celdas.map((c) => c.y)),
              ancho:
                Math.max(...celdas.map((c) => c.x + c.ancho)) - Math.min(...celdas.map((c) => c.x)),
              alto:
                Math.max(...celdas.map((c) => c.y + c.alto)) - Math.min(...celdas.map((c) => c.y)),
            },
          ];
    return rectangulos.map((r) => ({
      x: Math.max(0.12, r.x - aire),
      y: Math.max(0.12, r.y - aire),
      ancho: Math.min(ancho - 0.24, r.ancho + 2 * aire),
      alto: Math.min(alto - 0.24, r.alto + 2 * aire),
    }));
  }

  /** Mismos bloques con otros valores: se funden los colores y se mueven las alturas. */
  private actualizar(): void {
    const piezas = new Map(this.escena?.piezas.map((p) => [p.id, p]));
    const ahora = performance.now();
    for (const b of this.bloques) b.pieza = piezas.get(b.pieza.id) ?? b.pieza;
    this.medirTorres();
    for (const b of this.bloques) {
      b.desde = { x: b.x, z: b.z, ancho: b.ancho, fondo: b.fondo, altura: b.altura };
      b.hasta = { ...b.hasta, altura: this.alturaDe(b.pieza) };
      b.colorFinal = aColor(colorBloque(b.pieza.proporcion));
      b.inicio = ahora + (b.x + this.plato.ancho / 2) * 22;
      b.duracion = 800;
      b.listo = false;
    }
    this.pintarAnillo();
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

  private levantar(
    clave: string,
    celda: Celda,
    pieza: PiezaEscena,
    anterior: Bloque | undefined,
    ahora: number,
  ): Bloque {
    const { ancho, alto } = this.plato;
    const aire = Math.min(0.03, celda.ancho * 0.07, celda.alto * 0.07);
    const hasta: Caja3 = {
      x: celda.x + celda.ancho / 2 - ancho / 2,
      z: celda.y + celda.alto / 2 - alto / 2,
      ancho: celda.ancho - 2 * aire,
      fondo: celda.alto - 2 * aire,
      altura: this.alturaDe(pieza),
    };
    const color = aColor(colorBloque(pieza.proporcion));
    const desde: Caja3 = anterior
      ? {
          x: anterior.x,
          z: anterior.z,
          ancho: anterior.ancho,
          fondo: anterior.fondo,
          altura: anterior.altura,
        }
      : { ...hasta, altura: BASE_BLOQUE + 0.02 };
    // Los nuevos salen del centro hacia afuera; los que ya estaban, todos a la vez.
    const demora =
      anterior || this.movimientoReducido.matches ? 0 : 130 + Math.hypot(hasta.x, hasta.z) * 38;
    return {
      ...desde,
      clave,
      pieza,
      desde,
      hasta,
      color: anterior?.color ?? color.clone(),
      colorFinal: color,
      recorte: {
        x: (celda.x + aire) / ancho,
        y: (celda.y + aire) / alto,
        ancho: hasta.ancho / ancho,
        alto: hasta.fondo / alto,
      },
      tinta: anterior ? 1 : 0,
      brillo: 0,
      inicio: ahora + demora,
      duracion: 860,
      listo: false,
      apretado: false,
      presion: 0,
      senalado: false,
      realce: 0,
      ola: 0,
    };
  }

  // ---------------------------------------------------------------- Textos

  private lamina(): Lamina {
    return {
      ...this.plato,
      sectores: this.disposicion.sectores,
      torres: this.torres,
      mirada: { cuarto: this.cuarto, tangente: Math.tan(this.inclinacion), px: this.px },
      celular: this.celular,
      lectura: this.px / this.nivelTextos,
      canto: this.canto,
      verPieza: this.escena?.grupo ? this.escena.verPieza : null,
      familia: this.familia,
      medir: this.medir,
    };
  }

  private repintar(duracion: number): void {
    if (!this.armado) return;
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
    // El disco se pierde detrás de los controles, sin un borde que lo corte.
    const [inicio, termino] = [Math.round(y), Math.round(fin)];
    this.lienzo.style.maskImage = `linear-gradient(transparent ${inicio - 50}px, #000 ${inicio + 8}px, #000 ${termino - 26}px, transparent ${termino + 22}px)`;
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
        for (const y of [-0.5, this.alturaMaxima * 0.8]) {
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
    }
    const zona = this.zona();
    const cambio =
      !antes || Math.abs(zona.ancho - antes.ancho) > 2 || Math.abs(zona.alto - antes.alto) > 40;
    if (this.armado && cambio) {
      window.clearTimeout(this.reacomodo);
      this.reacomodo = window.setTimeout(() => this.armar(), 160);
    }
    if (this.armado) this.dibujar();
    this.despertar();
  }

  private aplicarNitidez(): void {
    this.render.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.nitidez));
    this.render.setSize(this.ancho, this.alto, false);
    this.revelado.medir(this.lienzo.width, this.lienzo.height);
    this.tomas = 0;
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
    if (!this.armado || !this.montado) return;
    // Tras una pausa, el primer cuadro no cuenta el tiempo que el plato estuvo quieto.
    const ms = this.cuadroAnterior ? Math.min(400, ahora - this.cuadroAnterior) : 16;
    this.cuadroAnterior = ahora;
    const sigue = this.avanzar(ahora, ms);
    this.tomas = sigue || !this.revelado.promedia ? 0 : this.tomas + 1;
    this.dibujar();
    if (sigue) this.vigilarFluidez(ms);
    else this.cuadroAnterior = 0;
    // Quieto, sigue sacando tomas hasta que la foto queda limpia.
    if (sigue || (this.tomas < TOMAS && this.revelado.promedia)) this.despertar();
  };

  /** Avanza todo un cuadro. Devuelve `true` mientras algo se siga moviendo. */
  private avanzar(ahora: number, ms: number): boolean {
    const girando = this.avanzarGiro(ms);
    this.orientar();
    const movimientos = [
      girando,
      this.avanzarZoom(ms, girando),
      this.avanzarCamara(ms, girando),
      this.laminas.avanzar(ahora),
    ];
    let moviendo = false;
    for (const b of [...this.bloques, ...this.salientes]) {
      moviendo = this.avanzarBloque(b, ahora, ms) || moviendo;
    }
    this.salientes = this.salientes.filter((b) => !b.listo);
    if (moviendo || this.sucio) {
      this.sucio = moviendo;
      const todos = [...this.bloques, ...this.salientes];
      this.bloques3d.poner(todos);
      this.campo.actualizar(
        this.plato,
        todos.map((b) => ({ ...b, r: b.color.r, g: b.color.g, b: b.color.b })),
      );
    }
    return movimientos.includes(true) || moviendo;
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

  /** Zoom que se ve ahora: girar lo va soltando. */
  private get zoomVisible(): Zoom {
    const escala = zoomAlGirar(this.zoom.escala, this.giro.angulo - this.anguloZoom);
    return { ...this.zoom, escala };
  }

  private avanzarZoom(ms: number, girando: boolean): boolean {
    if (this.zoomEnGiro) {
      this.anguloZoom = this.giro.angulo;
      this.zoomEnGiro = girando;
    }
    if (!this.soltandoZoom) return false;
    this.zoom.escala += (1 - this.zoom.escala) * acercar(ms, 190);
    if (this.zoom.escala > 1.003 && !this.movimientoReducido.matches) return true;
    this.zoom = SIN_ZOOM;
    this.soltandoZoom = false;
    this.reescribir();
    return true;
  }

  /** De cerca se leen textos más chicos: vuelve a escribirlos para la distancia de ahora. */
  private reescribir(): void {
    const { escala } = this.zoom;
    const nivel = escala > 2.1 ? 2.4 : escala > 1.3 ? 1.6 : 1;
    if (nivel === this.nivelTextos) return;
    this.nivelTextos = nivel;
    this.repintar(220);
  }

  /** Girar a otra parada suelta el zoom; si el plato vuelve a donde estaba, el zoom también. */
  private revisarZoom(): void {
    if (Math.abs(this.giro.destino - this.anguloZoom) > 0.02) this.soltandoZoom = true;
  }

  private enfocar(camara: PerspectiveCamera, corrido: Punto = { x: 0, y: 0 }): void {
    const zoom = this.zoomVisible;
    const esquina = esquinaVisible(zoom);
    camara.setViewOffset(
      this.ancho,
      this.alto,
      this.vista.dx + esquina.x + corrido.x / zoom.escala,
      this.vista.dy + esquina.y + corrido.y / zoom.escala,
      this.ancho / zoom.escala,
      this.alto / zoom.escala,
    );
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
    let sigue = false;
    let altura = b.hasta.altura;
    if (!b.listo) {
      const t = this.movimientoReducido.matches ? 1 : (ahora - b.inicio) / b.duracion;
      const avance = frenado(t);
      for (const eje of ["x", "z", "ancho", "fondo"] as const) {
        b[eje] = b.desde[eje] + (b.hasta[eje] - b.desde[eje]) * avance;
      }
      altura = b.desde.altura + (b.hasta.altura - b.desde.altura) * avance;
      if (b.hasta.altura > 0) b.tinta = Math.max(b.tinta, limitar(t * 2.5 - 0.6, 0, 1));
      b.listo = t >= 1;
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
      Math.abs(b.color.r - b.colorFinal.r) +
      Math.abs(b.color.g - b.colorFinal.g) +
      Math.abs(b.color.b - b.colorFinal.b);
    if (diferencia > 0.003) {
      b.color.lerp(b.colorFinal, acercar(ms, 160));
      sigue = true;
    }
    b.altura = altura + b.realce * 0.1 - b.presion * Math.min(0.26, Math.max(0, altura) * 0.5);
    b.brillo = b.presion * 0.45 + b.realce * 0.5;
    return sigue;
  }

  private dibujar(): void {
    const { angulo } = this.giro;
    this.mesa.rotation.y = -angulo;
    this.ubicarCamara(this.camara, this.vista, 0);
    // Cada toma mueve una pizca el encuadre y la luz (serie R2: reparte parejo).
    const i = this.tomas;
    const corrido = (k: number) => (i > 1 ? ((i * k) % 1) - 0.5 : 0);
    this.enfocar(this.camara, {
      x: corrido(0.7548776662) * this.paso,
      y: corrido(0.5698402909) * this.paso,
    });
    const giro = corrido(0.8191725134) * 2 * Math.PI;
    const radio = i > 1 ? Math.sqrt((i * 0.6710436067) % 1) * 2.6 : 0;
    this.sol.position.set(-10.5 + Math.cos(giro) * radio, 19, -5.5 + Math.sin(giro) * radio);
    this.revelado.cuadro(this.escena3d, this.camara, this.tomas);
  }

  /** Un píxel del lienzo, en px de la página. */
  private get paso(): number {
    return this.ancho / Math.max(1, this.lienzo.width);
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
    // En coordenadas del plato es la cámara la que da la vuelta.
    this.ubicarCamara(this.ensayo, this.vista, this.giro.angulo);
    this.enfocar(this.ensayo);
    this.rayo.setFromCamera(punto, this.ensayo);
    this.ensayo.clearViewOffset();
    const { ray } = this.rayo;
    let cerca = Infinity;
    let tocado: Bloque | null = null;
    const choque = new Vector3();
    const caja = new Box3();
    for (const b of this.bloques) {
      caja.min.set(b.x - b.ancho / 2, 0, b.z - b.fondo / 2);
      caja.max.set(b.x + b.ancho / 2, b.altura, b.z + b.fondo / 2);
      if (!ray.intersectBox(caja, choque)) continue;
      const distancia = choque.distanceTo(ray.origin);
      if (distancia < cerca) [cerca, tocado] = [distancia, b];
    }
    if (tocado) return tocado.pieza.id;

    // Tocar el nombre de un sector, en el cuerpo, vale como tocar el sector.
    const piso = { point: ray.intersectPlane(new Plane(new Vector3(0, 1, 0), 0), choque) };
    if (!piso.point) return null;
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

  acercar(factor: number, antes: Punto, ahora: Punto): void {
    if (this.zoom.escala === 1 && factor <= 1) return;
    if (this.soltandoZoom || this.zoom.escala === 1) {
      // Parte de lo que se ve ahora, aunque el plato todavía esté girando.
      this.zoom = this.zoomVisible;
      this.anguloZoom = this.giro.angulo;
      this.zoomEnGiro = true;
      this.soltandoZoom = false;
    }
    this.zoom = pellizcar(this.zoom, { factor, antes, ahora }, this.zona());
    this.tomas = 0;
    this.despertar();
  }

  fijarZoom(): void {
    if (this.zoom.escala < 1.04) this.soltandoZoom = true;
    this.reescribir();
    this.despertar();
  }

  /** Radianes por píxel: el borde del plato sigue al dedo. */
  private get radianesPorPixel(): number {
    return (1.25 * this.px) / (Math.min(this.plato.ancho, this.plato.alto) / 2);
  }

  arrastrar(dx: number): void {
    if (!this.giro.enMano) {
      this.zoomEnGiro = false;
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
    this.revisarZoom();
    this.despertar();
  }

  rodar(giro: number): void {
    this.zoomEnGiro = false;
    this.giro.destino += giro;
    window.clearTimeout(this.finDeRueda);
    this.finDeRueda = window.setTimeout(() => {
      this.giro.destino = paradaCercana(this.giro.destino, this.desvio, Math.sign(giro));
      this.revisarZoom();
      this.despertar();
    }, 150);
    this.despertar();
  }
}
