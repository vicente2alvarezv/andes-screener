import {
  BufferAttribute,
  Color,
  ExtrudeGeometry,
  Group,
  LatheGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  Path,
  PlaneGeometry,
  ShaderMaterial,
  Shape,
  TorusGeometry,
  Vector2,
  Vector3,
  type BufferGeometry,
  type IUniform,
  type Texture,
} from "three";
import { toCreasedNormals } from "three/addons/utils/BufferGeometryUtils.js";
import type { Rectangulo } from "@/lib/calculos/heatmap";
import { CUARTO } from "@/lib/relieve/giro";
import { GLSL_CAMPO } from "./campo";

/** Alto del cuerpo de metal donde van incrustados los bloques. */
const GROSOR = 0.62;
const HONDO = 0.17;
const DISCO = 0.26;

function contorno<T extends Path>(forma: T, r: Rectangulo, radio: number): T {
  const { x, y, ancho, alto } = r;
  const k = Math.min(radio, ancho / 2, alto / 2);
  forma.moveTo(x + k, y);
  forma.lineTo(x + ancho - k, y);
  forma.absarc(x + ancho - k, y + k, k, -CUARTO, 0, false);
  forma.lineTo(x + ancho, y + alto - k);
  forma.absarc(x + ancho - k, y + alto - k, k, 0, CUARTO, false);
  forma.lineTo(x + k, y + alto);
  forma.absarc(x + k, y + alto - k, k, CUARTO, 2 * CUARTO, false);
  forma.lineTo(x, y + k);
  forma.absarc(x + k, y + k, k, 2 * CUARTO, 3 * CUARTO, false);
  return forma;
}

/** El biselado suaviza las normales del borde; las caras planas tienen que seguir planas. */
function aplanar(forma: BufferGeometry): BufferGeometry {
  const p = forma.getAttribute("position");
  const n = forma.getAttribute("normal");
  const [a, b, c] = [new Vector3(), new Vector3(), new Vector3()];
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i);
    b.fromBufferAttribute(p, i + 1).sub(a);
    c.fromBufferAttribute(p, i + 2).sub(a);
    const { y } = b.cross(c).normalize();
    if (Math.abs(y) > 0.999) for (let k = 0; k < 3; k++) n.setXYZ(i + k, 0, y, 0);
  }
  return forma;
}

/**
 * El mueble de los bloques: un cuerpo de metal con una cavidad por sector, sobre un disco torneado con un
 * anillo de luz. El anillo toma el color del mercado.
 */
export class Cuerpo {
  readonly grupo = new Group();
  /** Lo que no gira: el suelo de la sala. */
  readonly suelo: Mesh<PlaneGeometry, ShaderMaterial>;
  readonly colorAnillo = new Color(0.3, 0.3, 0.3);
  private readonly metal: MeshPhysicalMaterial;
  private readonly fondo: MeshPhysicalMaterial;
  private readonly torneado: MeshPhysicalMaterial;
  private readonly luz = new MeshBasicMaterial({ toneMapped: false });
  private bandeja: Mesh<BufferGeometry, MeshPhysicalMaterial>;
  private piso: Mesh<PlaneGeometry, MeshPhysicalMaterial>;
  private disco: Mesh<BufferGeometry, MeshPhysicalMaterial>;
  private anillo: Mesh<BufferGeometry, MeshBasicMaterial>;
  private readonly ladoPlato = { value: new Vector2(1, 1) };
  private readonly radio = { value: 8 };
  /** 0 en el tema oscuro, 1 en el claro. */
  private readonly claro = { value: 0 };

  constructor(uniformes: Record<string, IUniform>) {
    this.metal = new MeshPhysicalMaterial({
      color: new Color(0.06, 0.066, 0.076),
      metalness: 0.9,
      roughness: 0.34,
    });
    this.metal.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniformes, {
        ladoPlato: this.ladoPlato,
        claro: this.claro,
      });
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vLugar; varying vec3 vN;")
        .replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nvLugar = position; vN = normal;",
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>
          ${GLSL_CAMPO}
          uniform sampler2D piso; uniform sampler2D pisoSiguiente; uniform float avance;
          uniform vec2 ladoPlato; uniform float claro;
          varying vec3 vLugar; varying vec3 vN;`,
        )
        .replace(
          "#include <aomap_fragment>",
          `float cielo = cieloVisible(vLugar, normalize(vN));
          reflectedLight.indirectDiffuse *= cielo;
          reflectedLight.indirectSpecular *= mix(0.25, 1.0, cielo);
          reflectedLight.indirectDiffuse += luzRebotada(vLugar, vN) * 0.2;
          reflectedLight.indirectSpecular += luzRebotada(vLugar, vN) * 0.06;`,
        )
        .replace(
          "#include <opaque_fragment>",
          `vec2 uvPiso = vec2(vLugar.x / ladoPlato.x + 0.5, 0.5 - vLugar.z / ladoPlato.y);
          float grabado = mix(texture2D(piso, uvPiso).r, texture2D(pisoSiguiente, uvPiso).r, avance)
            * smoothstep(0.9, 0.98, vN.y);
          outgoingLight = mix(outgoingLight, mix(vec3(0.74, 0.77, 0.81), vec3(0.02, 0.024, 0.032), claro), grabado);
          #include <opaque_fragment>`,
        );
    };
    this.fondo = new MeshPhysicalMaterial({
      color: new Color(0.012, 0.013, 0.016),
      roughness: 0.6,
      envMapIntensity: 0.25,
    });
    this.torneado = new MeshPhysicalMaterial({
      color: new Color(0.042, 0.046, 0.054),
      metalness: 1,
      roughness: 0.4,
      anisotropy: 0.85,
      envMapIntensity: 0.5,
    });
    this.torneado.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, {
        radio: this.radio,
        ladoPlato: this.ladoPlato,
        claro: this.claro,
      });
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vLugar; varying vec3 vN;")
        .replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nvLugar = position; vN = normal;",
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          "#include <common>\nuniform float radio; uniform float claro; uniform vec2 ladoPlato;\nvarying vec3 vLugar; varying vec3 vN;",
        )
        .replace(
          "#include <opaque_fragment>",
          `float r = length(vLugar.xz);
          float a = atan(vLugar.z, vLugar.x) / 6.2831853;
          float arriba = smoothstep(0.9, 0.99, vN.y);
          // Marcas de un dial: hacen visible el giro.
          float n = a * 180.0;
          float cerca = abs(fract(n + 0.5) - 0.5) * 6.2831853 * r / 180.0;
          float mayor = 1.0 - step(0.5, abs(mod(floor(n + 0.5), 15.0)));
          float largo = mix(0.14, 0.3, mayor);
          float borde = radio - 0.2;
          float fr = fwidth(r) * 0.8; float fc = fwidth(cerca) * 0.8;
          float marca = (1.0 - smoothstep(0.011 - fc, 0.011 + fc, cerca))
            * smoothstep(borde - largo - fr, borde - largo + fr, r) * (1.0 - smoothstep(borde - fr, borde + fr, r));
          outgoingLight = mix(outgoingLight, vec3(mix(mix(0.2, 0.5, mayor), mix(0.2, 0.05, mayor), claro)), marca * arriba);
          // Sombra de contacto del cuerpo, que se apoya en el disco.
          vec2 q = abs(vLugar.xz) - ladoPlato * 0.5 + 0.62;
          float lejos = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.62;
          outgoingLight *= 1.0 - mix(0.82, 0.6, claro) * exp(-max(lejos, 0.0) * 2.6);
          // Surcos finísimos del torneado.
          outgoingLight *= 1.0 + 0.05 * sin(r * 90.0) * (1.0 - smoothstep(0.2, 1.2, fwidth(r * 90.0)));
          #include <opaque_fragment>`,
        );
    };

    this.suelo = new Mesh(
      new PlaneGeometry(1, 1),
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        premultipliedAlpha: true,
        uniforms: {
          radio: this.radio,
          claro: this.claro,
          tono: { value: this.colorAnillo },
        },
        vertexShader:
          "varying vec2 p; void main(){ p = position.xy * 80.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position.xy * 80.0, 0.0, 1.0); }",
        fragmentShader: /* glsl */ `
          uniform float radio; uniform float claro; uniform vec3 tono; varying vec2 p;
          void main() {
            float d = max(0.0, length(p) - radio);
            float halo = exp(-d * 1.3) * 0.07 + exp(-d * 4.5) * 0.2;
            float sombra = exp(-max(0.0, length(p - vec2(0.7, -0.5)) - radio) * 0.75) * 0.6;
            // Sobre fondo oscuro la luz se suma; sobre fondo claro, tiñe.
            float tinte = halo * 1.5;
            vec4 noche = vec4(tono * halo, clamp(sombra * (1.0 - halo * 0.3), 0.0, 1.0));
            vec4 dia = vec4(tono * 0.5 * tinte, clamp(tinte + sombra * 0.3, 0.0, 1.0));
            gl_FragColor = mix(noche, dia, claro);
          }`,
      }),
    );
    this.suelo.rotation.x = -CUARTO;
    this.suelo.position.y = -GROSOR - DISCO - 0.12;

    const vacia = new PlaneGeometry(0.01, 0.01);
    this.bandeja = new Mesh<BufferGeometry, MeshPhysicalMaterial>(vacia, this.metal);
    this.piso = new Mesh(vacia, this.fondo);
    this.disco = new Mesh<BufferGeometry, MeshPhysicalMaterial>(vacia, this.torneado);
    this.anillo = new Mesh<BufferGeometry, MeshBasicMaterial>(vacia, this.luz);
    this.luz.color = this.colorAnillo;
    this.bandeja.castShadow = this.bandeja.receiveShadow = true;
    this.piso.receiveShadow = this.disco.receiveShadow = true;
    this.grupo.add(this.bandeja, this.piso, this.disco, this.anillo);
  }

  /** Grafito de noche, aluminio de día. `reflejo` es la sala que se ve en el metal. */
  vestir(claro: boolean, reflejo: Texture): void {
    this.claro.value = claro ? 1 : 0;
    if (claro) {
      this.metal.color.setRGB(0.66, 0.68, 0.71);
      this.torneado.color.setRGB(0.74, 0.76, 0.79);
    } else {
      this.metal.color.setRGB(0.06, 0.066, 0.076);
      this.torneado.color.setRGB(0.042, 0.046, 0.054);
    }
    this.metal.roughness = claro ? 0.42 : 0.34;
    this.fondo.color.setScalar(claro ? 0.16 : 0.013);
    for (const m of [this.metal, this.torneado]) m.envMap = reflejo;
    this.torneado.envMapIntensity = claro ? 0.95 : 0.5;
  }

  /** Talla el cuerpo para estos sectores. Los rectángulos vienen en coordenadas del plato. */
  tallar(plato: { ancho: number; alto: number }, cavidades: readonly Rectangulo[]): void {
    const { ancho, alto } = plato;
    this.ladoPlato.value.set(ancho, alto);
    const bisel = 0.05;
    // La forma se dibuja parada y después se acuesta: su "y" es el fondo del plato.
    const forma = contorno(new Shape(), { x: -ancho / 2, y: -alto / 2, ancho, alto }, 0.62);
    for (const c of cavidades) {
      const hueco = {
        x: c.x - ancho / 2,
        y: alto / 2 - c.y - c.alto,
        ancho: c.ancho,
        alto: c.alto,
      };
      forma.holes.push(contorno(new Path(), hueco, 0.14));
    }
    const cuerpo = new ExtrudeGeometry(forma, {
      depth: GROSOR - 2 * bisel,
      bevelEnabled: true,
      bevelThickness: bisel,
      bevelSize: bisel,
      bevelOffset: -bisel,
      bevelSegments: 4,
      curveSegments: 10,
    });
    cuerpo.rotateX(-CUARTO);
    cuerpo.translate(0, -GROSOR + bisel, 0);
    this.cambiar(this.bandeja, aplanar(toCreasedNormals(cuerpo, 0.7)));

    this.cambiar(this.piso, new PlaneGeometry(ancho - 0.3, alto - 0.3).rotateX(-CUARTO));
    this.piso.position.y = -HONDO;

    const radio = Math.hypot(ancho, alto) / 2 + 0.75;
    this.radio.value = radio;
    const k = 0.09;
    const perfil = [new Vector2(0, 0), new Vector2(radio * 0.5, 0), new Vector2(radio - k, 0)];
    for (let i = 1; i <= 8; i++) {
      const a = (i / 8) * CUARTO;
      perfil.push(new Vector2(radio - k + Math.sin(a) * k, -k + Math.cos(a) * k));
    }
    perfil.push(new Vector2(radio, -DISCO));
    const disco = new LatheGeometry(perfil.reverse(), 160);
    const lugar = disco.getAttribute("position");
    const tangentes = new Float32Array(lugar.count * 4);
    for (let i = 0; i < lugar.count; i++) {
      const largo = Math.hypot(lugar.getX(i), lugar.getZ(i)) || 1;
      tangentes.set([-lugar.getZ(i) / largo, 0, lugar.getX(i) / largo, 1], i * 4);
    }
    disco.setAttribute("tangent", new BufferAttribute(tangentes, 4));
    this.cambiar(this.disco, disco);
    this.disco.position.y = -GROSOR;

    this.cambiar(this.anillo, new TorusGeometry(radio - 0.03, 0.035, 8, 180).rotateX(CUARTO));
    this.anillo.position.y = -GROSOR - DISCO - 0.03;
  }

  private cambiar(malla: Mesh<BufferGeometry>, forma: BufferGeometry): void {
    malla.geometry.dispose();
    malla.geometry = forma;
  }

  liberar(): void {
    for (const m of [this.bandeja, this.piso, this.disco, this.anillo, this.suelo]) {
      m.geometry.dispose();
    }
    for (const m of [this.metal, this.fondo, this.torneado, this.luz, this.suelo.material]) {
      m.dispose();
    }
  }
}
