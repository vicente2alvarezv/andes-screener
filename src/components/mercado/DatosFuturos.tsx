import { io } from "next/cache";
import { FichaFuturo } from "@/components/relieve/FichaFuturo";
import { Relieve } from "@/components/relieve/Relieve";
import { MINUTOS_PAUSA_FUTUROS } from "@/config/futuros";
import { NOMBRE_PERIODO } from "@/config/periodos";
import { SITE } from "@/config/site";
import { paraFicha } from "@/lib/datos/filas";
import { obtenerFuturos, type AccionFueraDeHorario } from "@/lib/datos/futuros";
import { obtenerMercado } from "@/lib/datos/mercado";
import { platoDeFuturos } from "@/lib/datos/relieve";
import { formatearMomento, formatearPrecio } from "@/lib/format";
import { fechaEnZona } from "@/lib/providers/reparacion";
import { cn } from "@/lib/utils";
import { EnlaceAccion } from "./EnlaceAccion";
import { FichaAccion } from "./FichaAccion";
import { Panel } from "./Panel";
import { RefrescoAutomatico } from "./RefrescoAutomatico";
import { TiraIndicadores } from "./TiraIndicadores";
import { Variacion } from "./Variacion";

function Lista({ titulo, filas }: { titulo: string; filas: readonly AccionFueraDeHorario[] }) {
  return (
    <div>
      <h3 className="mb-1.5 text-xs font-semibold text-text-muted">{titulo}</h3>
      {filas.length === 0 ? (
        <p className="text-sm text-text-subtle">Ninguna por ahora.</p>
      ) : (
        <ol className="flex flex-col">
          {filas.map((f) => (
            <li
              key={f.ticker}
              className="flex items-center justify-between gap-3 border-b border-border py-2 text-sm last:border-b-0"
            >
              <EnlaceAccion
                ticker={f.ticker}
                simbolo={f.simbolo}
                className="min-w-0 flex-1 truncate"
              >
                <span className="font-semibold text-text">{f.ticker}</span>
                <span className="ml-2 text-xs text-text-muted">{f.nombreCorto}</span>
              </EnlaceAccion>
              <span className="text-xs text-text-muted tabular-nums">
                {formatearPrecio(f.precio, "USD")}
              </span>
              <Variacion valor={f.variacion} className="w-16 text-right" />
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

const TEXTO_FUERA = {
  despues: {
    titulo: "Acciones de EE.UU. después del cierre",
    texto:
      "La bolsa ya cerró, pero algunas acciones se siguen transando un rato más. El porcentaje compara con el precio de cierre.",
  },
  antes: {
    titulo: "Acciones de EE.UU. antes de la apertura",
    texto:
      "La bolsa todavía no abre, pero algunas acciones ya se transan. El porcentaje compara con el último cierre.",
  },
} as const;

/** Futuros y acciones fuera de horario. Va dentro de <Suspense>: la hora es la de la visita. */
export async function DatosFuturos() {
  // Todo se pide al visitar: sin esto, el build guardaría datos y los regeneraría sin visitas.
  await io();
  const [{ datos, ahora }, usa] = await Promise.all([
    obtenerFuturos(),
    obtenerMercado("internacional", "1D", "USD"),
  ]);
  if (!datos) {
    return (
      <p className="rounded-lg border border-border bg-surface px-4 py-3 text-sm text-text-muted">
        Yahoo Finance no entregó los futuros. Se vuelve a intentar en unos minutos.
      </p>
    );
  }
  const edad = (iso: string | null) => (iso ? (ahora - Date.parse(iso)) / 60_000 : Infinity);
  const transandose = edad(datos.ultimoPrecio) < MINUTOS_PAUSA_FUTUROS;
  const actualizando = edad(datos.consultadoEn) > 6;
  const bolsaAbierta = datos.estadoBolsa === "REGULAR";
  const fuera = datos.momento && !bolsaAbierta ? TEXTO_FUERA[datos.momento] : null;

  return (
    <div className="flex flex-col gap-4">
      <RefrescoAutomatico cadaSegundos={120} pronto={actualizando} />
      <FichaAccion
        mercado="internacional"
        moneda="USD"
        periodo={NOMBRE_PERIODO["1D"]}
        filas={usa.filas.map(paraFicha)}
      />
      <FichaFuturo tarjetas={datos.tarjetas} ahora={ahora} />
      <Relieve
        seccion="futuros"
        datos={platoDeFuturos(datos.tarjetas)}
        hoy={fechaEnZona(ahora / 1000, SITE.zonaHoraria)}
        abierta={transandose}
        actualizado={formatearMomento(datos.consultadoEn, ahora)}
        // Sin 3D, las tarjetas de más abajo dicen lo mismo.
        respaldo={null}
      />
      <p className="max-w-3xl text-md text-text-muted">
        <strong className="font-medium text-text">¿Qué es esto?</strong> Un futuro es un acuerdo
        para comprar o vender algo más adelante a un precio que se fija hoy. Los de la bolsa de
        EE.UU. se transan casi las 24 horas, de domingo en la tarde a viernes, así que muestran
        hacia dónde se mueven los precios cuando la bolsa está cerrada. No aseguran cómo va a abrir.
        De las tecnológicas se muestra la propia acción, que también se transa antes de que abra la
        bolsa y después de que cierra.
      </p>
      <div
        role="status"
        className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg border border-border bg-surface px-3.5 py-2 text-xs text-text-muted"
      >
        <span className="flex items-center gap-2 font-medium text-text">
          <span
            aria-hidden="true"
            className={cn(
              "size-2 rounded-full",
              transandose && !actualizando ? "animate-pulse bg-positive" : "bg-neutral",
            )}
          />
          Futuros: {actualizando ? "actualizando…" : transandose ? "transándose ahora" : "en pausa"}
        </span>
        <span className="font-medium text-text tabular-nums">
          Actualizado {formatearMomento(datos.consultadoEn, ahora)}
        </span>
        <span>Retraso de hasta 10 min · Fuente: Yahoo Finance (no oficial)</span>
      </div>

      <TiraIndicadores indicadores={datos.tarjetas} ahora={ahora} enGrilla />
      <p className="text-2xs text-text-subtle">
        El porcentaje compara con el último cierre. Con la bolsa abierta, el de las tecnológicas
        compara con el cierre del día anterior.
      </p>

      <Panel titulo={fuera?.titulo ?? "Acciones de EE.UU. fuera de horario"}>
        {fuera ? (
          <div className="flex flex-col gap-4">
            <p className="max-w-3xl text-sm text-text-muted">
              {fuera.texto} Como se transan pocas, los precios pueden saltar más de lo normal.
            </p>
            <div className="grid grid-cols-1 gap-x-8 gap-y-5 md:grid-cols-2">
              <Lista titulo="Las que más suben" filas={datos.suben} />
              <Lista titulo="Las que más bajan" filas={datos.bajan} />
            </div>
          </div>
        ) : (
          <p className="text-sm text-text-muted">
            {bolsaAbierta
              ? "La bolsa de Nueva York está abierta: mira las acciones en vivo en la pestaña Estados Unidos. Aquí aparecen cuando cierra."
              : "No hay transacciones fuera de horario en este momento."}
          </p>
        )}
      </Panel>
    </div>
  );
}
