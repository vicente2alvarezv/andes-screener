import { io } from "next/cache";
import { obtenerDatosAfp } from "@/lib/datos/afp";
import { esAfpId } from "@/lib/providers/sp-afp";

/** Los valores cuota son diarios: seis horas en el CDN, y un día más sirviendo los anteriores si la SP cae. */
const CACHE = { "Cache-Control": "public, s-maxage=21600, stale-while-revalidate=86400" };

/**
 * GET /api/afp · GET /api/afp?afp=habitat
 * Las 7 AFP con sus fondos A a E según la Superintendencia de Pensiones: valor cuota y patrimonio,
 * rentabilidad real y cartera. Sin `afp`, todas sin las series; con `afp`, esa AFP con el valor
 * cuota semanal del último año (D46).
 */
export async function GET(request: Request) {
  await io();
  const afp = new URL(request.url).searchParams.get("afp");
  if (afp !== null && !esAfpId(afp)) {
    return Response.json({ error: "No hay una AFP con ese nombre" }, { status: 404 });
  }
  try {
    const { afps, ...resto } = await obtenerDatosAfp();
    if (afp === null) {
      const sinSeries = afps.map((a) => ({
        ...a,
        fondos: a.fondos.map(({ tipo, cuota, patrimonioComun, rentabilidad, cartera }) => ({
          tipo,
          cuota,
          patrimonioComun,
          rentabilidad,
          cartera,
        })),
      }));
      return Response.json({ ...resto, afps: sinSeries }, { headers: CACHE });
    }
    const una = afps.find((a) => a.id === afp)!;
    return Response.json({ ...resto, afp: una }, { headers: CACHE });
  } catch (error) {
    console.error("[afp]", error instanceof Error ? error.message : error);
    return Response.json(
      {
        error:
          "La Superintendencia de Pensiones no respondió; los datos de las AFP no están disponibles por ahora",
      },
      { status: 502 },
    );
  }
}
