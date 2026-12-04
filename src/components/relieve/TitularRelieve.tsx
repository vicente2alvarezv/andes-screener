import type { SeccionId } from "@/config/mercados";
import { PERIODOS, type Periodo } from "@/config/periodos";
import { TEXTOS_RELIEVE } from "@/config/relieve";
import { armarTitular, contarAmplitud, cuandoFue } from "@/lib/calculos/titular";
import type { DatosPlato } from "@/lib/datos/relieve";
import { cambioDeGrupo } from "@/lib/relieve/escena";

const COLOR = { 1: "text-positive", 0: "text-text", [-1]: "text-negative" } as const;

/** "Materias Primas" o "Comunicaciones" piden el verbo en plural. */
const PLURAL: Readonly<Record<string, string>> = {
  sube: "suben",
  baja: "bajan",
  subió: "subieron",
  bajó: "bajaron",
  "está sin cambios": "están sin cambios",
  "cerró sin cambios": "cerraron sin cambios",
  "quedó igual": "quedaron igual",
};
const esPlural = (nombre: string) => /^\S+s( |$)/.test(nombre);

interface TitularRelieveProps {
  seccion: SeccionId;
  datos: DatosPlato;
  periodo: Periodo;
  grupo: string | null;
  hoy: string;
  abierta: boolean;
  actualizado: string | null;
}

/** Qué hizo el mercado, o el sector elegido, en una frase. */
export function TitularRelieve({
  seccion,
  datos,
  periodo,
  grupo,
  hoy,
  abierta,
  actualizado,
}: TitularRelieveProps) {
  const p = PERIODOS.indexOf(periodo);
  const { indice } = datos;
  const { sujeto } = TEXTOS_RELIEVE[seccion];
  const piezas = datos.piezas.filter((pieza) => grupo === null || pieza.grupo === grupo);
  const { suben, bajan, iguales } = contarAmplitud(piezas.map((x) => x.variacion[p] ?? null));
  const conDato = suben + bajan + iguales;
  const fechaSesion = indice?.fecha ?? hoy;
  const variacion = grupo ? cambioDeGrupo(piezas, periodo) : (indice?.variacion[p] ?? null);
  const aproximada = !grupo && (indice?.aproximada[p] ?? false);
  const enCurso = periodo === "YTD" || (periodo === "1D" && abierta);
  const sube = (n: number) =>
    enCurso ? (n === 1 ? "sube" : "suben") : n === 1 ? "subió" : "subieron";
  const baja = (n: number) =>
    enCurso ? (n === 1 ? "baja" : "bajan") : n === 1 ? "bajó" : "bajaron";
  const titular =
    variacion === null ? null : armarTitular({ variacion, periodo, fechaSesion, hoy, abierta });

  return (
    <div aria-live="polite">
      <p className="text-xl leading-tight font-semibold tracking-tight text-text md:text-3xl">
        {titular ? (
          <>
            {grupo ?? (
              <>
                <span className="md:hidden">{sujeto.corto}</span>
                <span className="max-md:hidden">{sujeto.largo}</span>
              </>
            )}{" "}
            {grupo && esPlural(grupo) ? PLURAL[titular.verbo] : titular.verbo}{" "}
            {titular.cifra && (
              <span className={COLOR[titular.direccion]}>
                {aproximada && <span className="sr-only">aproximadamente </span>}
                {aproximada && <span aria-hidden="true">≈</span>}
                {titular.cifra}
              </span>
            )}{" "}
            {titular.cuando}
          </>
        ) : conDato > 0 ? (
          // El índice aún no tiene historia para este periodo (D24): se dice lo que sí se sabe.
          <>
            {suben} de {conDato} acciones {sube(suben)} {cuandoFue(periodo, fechaSesion, hoy)}
          </>
        ) : (
          "Sin datos por ahora"
        )}
      </p>
      {conDato > 0 && (
        <p className="mt-1 text-sm text-text-muted">
          {titular ? (
            <>
              {suben} {sube(suben)} y {bajan} {baja(bajan)}
            </>
          ) : (
            "Sin dato del índice en este periodo"
          )}
          {grupo && " · promedio según tamaño"}
          {!grupo && actualizado && <> · actualizado {actualizado}</>}
        </p>
      )}
    </div>
  );
}
