const limpiar = (texto: string) =>
  texto.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();

interface Buscable {
  ticker: string;
  nombre: string;
  nombreCorto: string;
}

/** Acciones que calzan con lo escrito, por símbolo o nombre y sin importar tildes. Pura. */
export function buscarAcciones<T extends Buscable>(
  acciones: readonly T[],
  texto: string,
  maximo = 8,
): T[] {
  const buscado = limpiar(texto);
  if (!buscado) return [];
  const puntaje = (a: T) => {
    const ticker = limpiar(a.ticker);
    const nombres = limpiar(`${a.nombreCorto} ${a.nombre}`);
    if (ticker === buscado) return 0;
    if (nombres.startsWith(buscado)) return 1;
    if (ticker.startsWith(buscado)) return 2;
    // Al inicio de una palabra: "chile" encuentra "Banco de Chile" y "google", "Alphabet (Google)".
    if (nombres.split(/[^\p{L}\p{N}&]+/u).some((p) => p.startsWith(buscado))) return 3;
    return nombres.includes(buscado) ? 4 : null;
  };
  return acciones
    .map((accion) => ({ accion, orden: puntaje(accion) }))
    .filter((x): x is { accion: T; orden: number } => x.orden !== null)
    .sort((a, b) => a.orden - b.orden)
    .slice(0, maximo)
    .map((x) => x.accion);
}
