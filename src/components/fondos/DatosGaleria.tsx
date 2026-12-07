import { io } from "next/cache";
import { Suspense } from "react";
import { categoriaFondo, movimientoPonderado } from "@/lib/calculos/fondos";
import { obtenerGaleriaFondos } from "@/lib/datos/fondos";
import { obtenerMercado } from "@/lib/datos/mercado";
import { textoMesLargo } from "@/lib/afp-vista";
import { administradoraCorta, celdasHoy, nombreFondoVisible } from "@/lib/fondos-vista";
import { RefrescoAutomatico } from "@/components/mercado/RefrescoAutomatico";
import { AvisoCartera } from "./AvisoCartera";
import { DatosRanking } from "./DatosRanking";
import { cotizacionesDe, variacionesDe } from "./datos-comunes";
import { GaleriaFondos, type TarjetaFondo } from "./GaleriaFondos";

/** Galería de fondos con la variación de hoy de sus acciones. Va dentro de <Suspense>. */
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
  // Sin precios de hoy, la galería igual se muestra: los mapas quedan en gris.
  const mercado = await obtenerMercado("chile", "1D", "CLP").catch(() => null);
  const cotizaciones = mercado ? cotizacionesDe(mercado) : new Map();
  const variaciones = variacionesDe(cotizaciones);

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
    sinCartera: true,
  }));
  const atrasados = galeria.fondos.filter((f) => f.periodo !== galeria.periodo).length;

  return (
    <div className="flex flex-col gap-4">
      <RefrescoAutomatico cadaSegundos={120} pronto={false} />
      <AvisoCartera periodo={galeria.periodo} url={galeria.fuente.url} atrasados={atrasados} />
      {/* El buscador lee la URL: necesita su propio límite de Suspense. */}
      <Suspense fallback={null}>
        <GaleriaFondos
          tarjetas={[...tarjetas, ...sinCartera]}
          ranking={
            <Suspense fallback={<div className="h-40 animate-pulse rounded-lg bg-surface" />}>
              <DatosRanking />
            </Suspense>
          }
        />
      </Suspense>
      <p className="max-w-3xl text-xs text-text-subtle">
        El color de cada mapa es la variación de hoy de cada acción. El porcentaje de la tarjeta
        promedia esas variaciones según la cartera informada: no es la rentabilidad del fondo, que
        además tiene bonos, caja y comisiones. Los grupos los arma Andes según la cartera.
      </p>
    </div>
  );
}
