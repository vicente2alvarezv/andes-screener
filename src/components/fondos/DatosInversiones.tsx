import { explicarInversion } from "@/lib/calculos/explicar-inversion";
import type { InversionFondo } from "@/lib/calculos/fondos";
import { obtenerGaleriaFondos } from "@/lib/datos/fondos";
import { obtenerRentaBolsa } from "@/lib/datos/rentabilidad-bolsa";
import { obtenerRentabilidadesFondos } from "@/lib/datos/rentabilidad-fondos";
import { nombreFondoVisible } from "@/lib/fondos-vista";
import { InversionesPrincipales, type DetalleInversion } from "./InversionesPrincipales";

/** Lo que se espera a las fuentes de rentabilidad antes de mostrar la lista sin ellas. */
const ESPERA_MS = 6000;

const conTope = <T,>(promesa: Promise<T>): Promise<T | null> =>
  Promise.race([promesa, new Promise<null>((r) => setTimeout(() => r(null), ESPERA_MS))]);

/**
 * Las 10 inversiones más grandes, cada una con qué es y, si hay fuente gratuita, su rentabilidad:
 * otro fondo chileno (AAFM) o un ETF o acción en bolsa (Yahoo). Va en su propio <Suspense>.
 */
export async function DatosInversiones({
  inversiones,
}: {
  inversiones: readonly InversionFondo[];
}) {
  const principales = inversiones.slice(0, 10);
  const [rentabilidades, galeria] = await Promise.all([
    conTope(obtenerRentabilidadesFondos()).catch(() => null),
    obtenerGaleriaFondos().catch(() => null),
  ]);
  const fondoDe = new Map(galeria?.fondos.map((f) => [f.run, f]) ?? []);
  const rentaFondo = new Map(rentabilidades?.fondos.map((r) => [r.run, r]) ?? []);
  const nombreFondo = (run: string) => {
    const f = fondoDe.get(run);
    return f ? nombreFondoVisible(f.nombreLargo ?? f.nombre) : null;
  };

  const detalles: DetalleInversion[] = await Promise.all(
    principales.map(async (i): Promise<DetalleInversion> => {
      const base = {
        llave: `${i.nemotecnico}-${i.tipo}`,
        porcentaje: i.porcentaje,
      };
      // Acciones chilenas que Andes cotiza: se abren con la ficha de acción que ya existe.
      if (i.clave?.startsWith("chile:")) {
        const ticker = i.clave.slice("chile:".length);
        return {
          ...base,
          titulo: i.nombre ?? ticker,
          resumen: `Acción chilena · ${ticker}`,
          accion: ticker,
          explicacion: null,
          renta: null,
        };
      }
      const explicacion = explicarInversion(i, nombreFondo);
      let renta: DetalleInversion["renta"] = null;
      const origen = explicacion.rentabilidad;
      if (origen?.tipo === "fondo") {
        const r = rentaFondo.get(origen.run);
        if (r) {
          renta = {
            fuente: "AAFM, con datos de RiskAmerica",
            moneda: r.moneda,
            periodos: [
              { nombre: "Este mes", valor: r.rentabilidad.mes },
              { nombre: "6 meses", valor: r.rentabilidad.seisMeses },
              { nombre: "1 año", valor: r.rentabilidad.unAño },
            ],
            enlace: fondoDe.has(origen.run) ? `/fondos/${origen.run}` : null,
          };
        }
      } else if (origen?.tipo === "bolsa") {
        const r = await conTope(obtenerRentaBolsa(origen.simbolo));
        if (r && (r.tresMeses !== null || r.unAño !== null)) {
          renta = {
            fuente: `Yahoo Finance (${r.simbolo}), con dividendos`,
            moneda: r.moneda,
            periodos: [
              { nombre: "3 meses", valor: r.tresMeses },
              { nombre: "1 año", valor: r.unAño },
            ],
            enlace: null,
          };
        }
      }
      return {
        ...base,
        titulo: explicacion.titulo,
        resumen: explicacion.resumen,
        accion: null,
        explicacion: {
          parrafos: explicacion.parrafos,
          datos: explicacion.datos,
          sinRentabilidad:
            renta === null
              ? (explicacion.sinRentabilidad ??
                "La fuente no entregó su rentabilidad por ahora. Vuelve a intentar más tarde.")
              : null,
        },
        renta,
      };
    }),
  );
  return <InversionesPrincipales detalles={detalles} />;
}
