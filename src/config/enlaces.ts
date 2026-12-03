/** Ficha de la acción en Yahoo Finance (toda acción del universo está ahí). */
export function enlaceYahoo(simboloYahoo: string): string {
  return `https://finance.yahoo.com/quote/${encodeURIComponent(simboloYahoo)}/`;
}

/** Google Finance: solo EE.UU. Al probar Entel y SQM (2026-12-03) respondió "Page Not Found". */
export function enlaceGoogle(ticker: string, bolsa: string | null): string | null {
  return bolsa ? `https://www.google.com/finance/quote/${ticker}:${bolsa}` : null;
}
