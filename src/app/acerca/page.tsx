import type { Metadata } from "next";
import { CONFIG_NOTICIAS } from "@/config/noticias";
import { CONFIG_SORPRESA } from "@/config/sorpresa";
import { SITE } from "@/config/site";

export const metadata: Metadata = {
  title: "Fuentes y metodología",
  description: "De dónde vienen los datos de Andes, con qué retraso y cómo se calculan.",
};

const FUENTES = [
  {
    nombre: "Yahoo Finance (no oficial)",
    uso: "Precios, históricos, capitalización, P/U y dividendos de las acciones; MSCI IPSA, dólar de mercado, cobre, S&P 500, DXY, petróleo WTI, oro, bono a 10 años de EE.UU. y el ETF de Chile en Nueva York.",
    nota: "La Bolsa de Santiago llega con unos 20 min de retraso. Las acciones de EE.UU. llegan en tiempo real: Yahoo declara 15 a 20 min, pero sus precios tienen segundos de antigüedad (medido el 8 dic 2026). Con la bolsa abierta, los precios de la tabla se renuevan cada pocos segundos.",
  },
  {
    nombre: "Servicio de Impuestos Internos (SII)",
    uso: "Valor oficial de la UF y dólar observado, desde sus tablas anuales públicas.",
    nota: "La UF se muestra hasta el día de hoy. El dólar observado se publica con uno o dos días de desfase.",
  },
  {
    nombre: "Diario Financiero, La Tercera Pulso, Cooperativa, CNBC y MarketWatch (RSS)",
    uso: "Noticias económicas, con enlace al medio.",
    nota: "Solo se muestran titular, medio y hora. Los feeds se revisan cada 5 minutos.",
  },
  {
    nombre: "Comisión para el Mercado Financiero (CMF)",
    uso: "Cartera mensual de inversiones de cada fondo mutuo (nacional y extranjera), nombre completo y administradora.",
    nota: "Es la cartera al cierre de cada mes, que los fondos informan en los primeros días del mes siguiente. Se revisa una vez al día.",
  },
  {
    nombre: "Asociación de Fondos Mutuos (AAFM), con datos de RiskAmerica",
    uso: "Rentabilidad y valor cuota diario de cada fondo mutuo: el ranking, la rentabilidad de las tarjetas y el gráfico de cada fondo.",
    nota: "Es la que muestra su comparador público. Se usa la serie de entrada de cada fondo (sin APV, institucionales ni montos mínimos altos), neta de comisiones y en su moneda. El gráfico divide el valor cuota de cada día por el del inicio y suma los dividendos repartidos, como la cifra oficial. Se revisa una vez al día.",
  },
  {
    nombre: "Superintendencia de Pensiones (SP)",
    uso: "Valor cuota y patrimonio diario de los fondos A a E de cada AFP, su rentabilidad real mensual y su cartera agregada (Cuadro Nº 2).",
    nota: "Los valores cuota son los confirmados por la SP, que no confirma todas las AFP el mismo día. La rentabilidad es del último mes publicado y la cartera, del cierre del mes que la SP publicó hacia el día 10 del siguiente. Se revisa cada 6 horas.",
  },
] as const;

const METODOLOGIA = [
  {
    titulo: "Variación por periodo",
    texto:
      "Se mide con cierres ajustados por dividendos y contando sesiones de la propia acción: 1S = 5, 1M = 21, 3M = 63 y 1A = 252 sesiones; YTD parte del último cierre del año anterior. La UF, que existe todos los días, usa días corridos.",
  },
  {
    titulo: "Cierres aproximados (≈)",
    texto:
      "Desde julio de 2026 Yahoo entrega algunos días de la Bolsa de Santiago con el cierre anterior repetido y volumen cero. Esos días se reconstruyen con el último precio transado del día y la cifra se marca con ≈. El MSCI IPSA, que en Yahoo no tiene historia diaria, se arma igual desde el 1 de septiembre de 2026.",
  },
  {
    titulo: "Sorpresa (σ)",
    texto: `Cuántas desviaciones típicas se movió una acción frente a su propia volatilidad diaria de las ${CONFIG_SORPRESA.ventanaVolatilidad} sesiones previas (mínimo ${CONFIG_SORPRESA.minimoObservaciones} datos). Un +2σ es un movimiento poco habitual para esa acción, no una predicción.`,
  },
  {
    titulo: "Noticias que más afectan a las empresas",
    texto: `Se eligen por reglas, no por IA. Entran solo noticias de las últimas ${CONFIG_NOTICIAS.ventanaHoras} horas que nombran a alguna empresa del mercado (con criterio conservador: "Santander" a secas no cuenta, porque puede ser el grupo español). Suman puntos: cada empresa mencionada, temas que suelen mover una acción (resultados, dividendos, fusiones, reguladores…), cada medio adicional que publica lo mismo y que la acción se mueva fuera de lo común ese día. Lo reciente pesa más. Las notas que nombran a más de ${CONFIG_NOTICIAS.maximoEmpresasPorNoticia} empresas (rankings, carteras recomendadas) no entran, y una empresa aparece una sola vez entre las destacadas.`,
  },
  {
    titulo: "Tecnológicas en Futuros",
    texto:
      "Se muestra el precio de la propia acción, también el de antes de la apertura y después del cierre, comparado con el último cierre de la bolsa. No se usan sus futuros porque se transan muy poco y su último precio puede tener días, ni los ETF de una sola acción, porque la mayoría multiplica el movimiento por dos.",
  },
  {
    titulo: "Mis inversiones: ahora en Cumbre",
    texto:
      "El CAPM y el optimizador de portafolios se mudaron a Cumbre (andes-portafolio.vercel.app), el sitio hermano de Andes, que usa los mismos datos. Usa retornos semanales de casi 3 años, con dividendos. El CAPM compara cada acción con su bolsa: el S&P 500, o las acciones del MSCI IPSA según su tamaño. La beta mide cuánto la sigue, y lo que le correspondía rendir es la tasa sin riesgo más beta por lo que la bolsa rindió sobre esa tasa. La tasa es la TPM del Banco Central en Chile y las letras a 13 semanas en EE.UU. El alfa es la diferencia con lo que rindió.",
  },
  {
    titulo: "Cómo optimiza un portafolio",
    texto:
      "Solo reparte entre las acciones que elegiste. “Menos riesgo propio” minimiza lo que no explican las dos bolsas ni el dólar; “Menos variación” minimiza la varianza total; “Riesgo parejo” iguala el aporte de cada acción. Todo en pesos y con covarianzas ajustadas (Ledoit-Wolf). “¿Habría funcionado?” elige la mezcla sin mirar el último año y después la mide en él. Una acción con menos de un año de historia no entra. Se calcula en tu dispositivo: tus acciones y montos no se envían. Describe el pasado: no proyecta rentabilidades ni recomienda comprar o vender.",
  },
  {
    titulo: "Fondos mutuos",
    texto:
      "Se agrupan por RUN, que es único, y se suman las filas repetidas de un mismo instrumento. Cada administradora informa su cartera en distintos días del mes: si un fondo aún no informa el último mes, se muestra con su cartera anterior y se dice de qué mes es. El mapa de cada fondo muestra sus acciones chilenas: el tamaño es su peso en la cartera informada y el color, cuánto cambió cada acción en el periodo elegido (hoy, 1 semana, 1 mes, 3 meses, 6 meses o 1 año, contados en sesiones de bolsa: 5, 21, 63, 126 y 252). La cifra grande promedia esos cambios según la cartera del cierre de mes; no es la rentabilidad del fondo, que además tiene bonos, caja y comisiones, y pudo cambiar su cartera desde entonces. “Contra el IPSA” compara el reparto de sus acciones chilenas con el del ETF It Now MSCI IPSA, que replica el índice: la coincidencia es la suma de los pesos que tienen en común. Los grupos de la galería (acciones chilenas, mixtos, bonos y depósitos, inversión extranjera) los arma Andes con la cartera; no son las categorías oficiales de cada fondo. “Cómo es su deuda” resume quién emite, cuándo vence, en qué moneda está y qué clasificación tiene la deuda del fondo, según esa misma cartera (plazo, moneda y clasificación solo existen para la deuda emitida en Chile). “Cuánto ha rentado” es la rentabilidad real de su valor cuota según la AAFM. Calcularla con los pesos de la cartera no sería confiable: la cartera es mensual, los bonos chilenos no tienen precios diarios gratuitos y faltan comisiones y caja.",
  },
  {
    titulo: "AFP",
    texto:
      "La rentabilidad real es la que calcula y publica la propia Superintendencia, descontada la variación de la UF; Andes no la recalcula. El mapa compara las 7 AFP en un mismo fondo: el tamaño es su patrimonio en ese fondo el último día que la SP confirmó para todas, y el color, su rentabilidad real en el periodo elegido. “Acciones” agrupa la renta variable (acciones, fondos que invierten en acciones y activos alternativos) y “bonos”, la renta fija (bonos, depósitos y similares), en Chile o en el extranjero. El valor cuota se muestra en pesos, sin descontar la inflación. Las AFP van en orden alfabético: Andes no las ordena por rentabilidad ni recomienda una AFP o un fondo.",
  },
  {
    titulo: "Hora de actualización",
    texto:
      "“Actualizado” es la hora en que se consultó a la fuente el dato más antiguo de la página; “Última transacción”, la hora del último precio que informa la Bolsa. La página se refresca sola: en Chile cada 2 minutos con la bolsa abierta y cada 5 cuando cierra; en EE.UU., cada 3 y cada 15.",
  },
] as const;

export default function PaginaAcerca() {
  return (
    <article className="mx-auto w-full max-w-3xl px-4 pt-8 md:px-6 md:pt-12">
      <h1 className="text-2xl font-semibold tracking-tight text-text md:text-3xl">
        Fuentes y metodología
      </h1>
      <p className="mt-3 text-md text-text-muted">
        Todo lo que muestra {SITE.nombreCompleto} sale de las fuentes de abajo. Si una fuente no
        responde, la página lo dice y no completa el dato.
      </p>

      <h2 className="mt-10 text-lg font-semibold text-text">Fuentes</h2>
      <ul className="mt-4 divide-y divide-border rounded-lg border border-border bg-surface">
        {FUENTES.map((fuente) => (
          <li key={fuente.nombre} className="px-4 py-3.5">
            <p className="text-sm font-medium text-text">{fuente.nombre}</p>
            <p className="mt-0.5 text-sm text-text-muted">{fuente.uso}</p>
            <p className="mt-1 text-xs text-text-subtle">{fuente.nota}</p>
          </li>
        ))}
      </ul>

      <h2 className="mt-10 text-lg font-semibold text-text">Cómo se calcula</h2>
      <dl className="mt-4 flex flex-col gap-5">
        {METODOLOGIA.map((m) => (
          <div key={m.titulo}>
            <dt className="text-sm font-medium text-text">{m.titulo}</dt>
            <dd className="mt-1 text-sm text-text-muted">{m.texto}</dd>
          </div>
        ))}
      </dl>

      <h2 className="mt-10 text-lg font-semibold text-text">Aviso</h2>
      <p className="mt-3 text-sm text-text-muted">{SITE.avisoLegal}</p>
    </article>
  );
}
