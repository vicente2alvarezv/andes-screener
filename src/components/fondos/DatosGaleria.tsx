import { io } from "next/cache";
import { Suspense } from "react";
import { categoriaFondo, movimientoPonderado } from "@/lib/calculos/fondos";
import { obtenerGaleriaFondos } from "@/lib/datos/fondos";
import { obtenerMercado } from "@/lib/datos/mercado";
import { obtenerRentabilidadesFondos } from "@/lib/datos/rentabilidad-fondos";
import { textoMesLargo } from "@/lib/afp-vista";
import { administradoraCorta, celdasHoy, nombreFondoVisible } from "@/lib/fondos-vista";
import { AvisoCumbre } from "@/components/inversiones/AvisoCumbre";
import { RefrescoAutomatico } from "@/components/mercado/RefrescoAutomatico";
import { AvisoCartera } from "./AvisoCartera";
import { cotizacionesDe, variacionesDe } from "./datos-comunes";
import { DatosRanking } from "./DatosRanking";
import { GaleriaFondos, type TarjetaFondo } from "./GaleriaFondos";

/**
 * Lo que las tarjetas esperan a la AAFM. Con la caché caliente responde al instante; la primera
 * carga del día tarda ~10 s y las tarjetas no deben esperarla: salen sin rentabilidad esa vez y
 * el pedido sigue y queda en caché.
 */
const ESPERA_RENTABILIDAD_MS = 4000;

function conTope<T>(promesa: Promise<T>, ms: number): Promise<T | null> {
  return Promise.race([
    promesa,
    new Promise<null>((resolver) => setTimeout(() => resolver(null), ms)),
  ]);
}

/** Ranking, galería de fondos y su rentabilidad real. Va dentro de <Suspense>. */
export async function DatosGaleria() {
  await io();
  let galeria;
  try {
    galeria = await obtenerGaleriaFondos();
  } catch (error) {
    console.error("[fondos]", error instanceof Error ? error.message : error);
    return (
      <p className="rounded-lg border border-border bg-surface px-4 py-3 text-sm text-text-muted">
        La CMF no respondió y la cartera de los fondos no está disponible por ahora. Vuelve a
        intentar en unos minutos.
      </p>
    );
  }
  // Sin precios de hoy o sin la AAFM, la galería igual se muestra: los mapas quedan en gris y
  // las tarjetas sin rentabilidad.
  const [mercado, rentabilidades] = await Promise.all([
    obtenerMercado("chile", "1D", "CLP").catch(() => null),
    conTope(
      obtenerRentabilidadesFondos().catch(() => null),
      ESPERA_RENTABILIDAD_MS,
    ),
  ]);
  const cotizaciones = mercado ? cotizacionesDe(mercado) : new Map();
  const variaciones = variacionesDe(cotizaciones);
  const rentaDe = new Map(rentabilidades?.fondos.map((r) => [r.run, r]) ?? []);

  const tarjetas: TarjetaFondo[] = galeria.fondos.map((f) => {
    const acciones = galeria.carteras[f.run];
    return {
      run: f.run,
      nombre: nombreFondoVisible(f.nombreLargo ?? f.nombre),
      administradora: administradoraCorta(f.administradora),
      categoria: categoriaFondo(f),
      acciones: f.acciones,
      totalPorTipo: f.totalPorTipo,
      celdas: acciones
        ? celdasHoy(acciones, cotizaciones).map(({ ticker, grupo, peso, color }) => ({
            ticker,
            grupo,
            peso,
            color,
          }))
        : null,
      variacionHoy: acciones
        ? (movimientoPonderado(acciones, variaciones)?.variacion ?? null)
        : null,
      aviso:
        f.periodo && f.periodo !== galeria.periodo
          ? `Cartera de ${textoMesLargo(f.periodo)}`
          : null,
      rentabilidad: rentaDe.get(f.run)?.rentabilidad ?? null,
    };
  });
  const sinCartera: TarjetaFondo[] = galeria.sinCartera.map((f) => ({
    run: f.run,
    nombre: nombreFondoVisible(f.nombreLargo),
    administradora: administradoraCorta(f.administradora),
    categoria: "mixto",
    acciones: 0,
    totalPorTipo: { acciones: 0, bonos: 0, depositos: 0, fondos: 0, otros: 0 },
    celdas: null,
    variacionHoy: null,
    aviso: null,
    rentabilidad: null,
    sinCartera: true,
  }));
  const atrasados = galeria.fondos.filter((f) => f.periodo !== galeria.periodo).length;

  return (
    <div className="flex flex-col gap-4">
      <RefrescoAutomatico cadaSegundos={120} pronto={false} />
      <Suspense fallback={<div className="h-96 animate-pulse rounded-xl bg-surface" />}>
        <DatosRanking
          fondos={tarjetas.map(({ run, nombre, administradora, categoria }) => ({
            run,
            nombre,
            administradora,
            categoria,
          }))}
        />
      </Suspense>
      <AvisoCumbre variante="fondos" />
      <AvisoCartera periodo={galeria.periodo} url={galeria.fuente.url} atrasados={atrasados} />
      {/* El buscador lee la URL: necesita su propio límite de Suspense. */}
      <Suspense fallback={null}>
        <GaleriaFondos tarjetas={[...tarjetas, ...sinCartera]} />
      </Suspense>
      <p className="max-w-3xl text-xs text-text-subtle">
        El color de cada mapa es la variación de hoy de cada acción, y el porcentaje de abajo a la
        derecha promedia esas variaciones según la cartera informada. La rentabilidad del fondo
        (&ldquo;rentó&rdquo;) es la de su valor cuota según la AAFM, ya descontadas las comisiones.
        Los grupos los arma Andes según la cartera.
      </p>
    </div>
  );
}
