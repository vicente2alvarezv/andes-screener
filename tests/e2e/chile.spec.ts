import { expect, test } from "@playwright/test";

/**
 * Funcionalidades de /chile que no dependen de qué marquen hoy los precios: la hora de
 * actualización, el filtro por sector, la descarga CSV y la sección de noticias.
 */
test("la barra de estado dice a qué hora se actualizaron los datos", async ({ page }) => {
  await page.goto("/chile");
  await expect(page.getByTestId("actualizado")).toHaveText(
    /^Actualizado (hoy|ayer|\d{1,2} [a-z]{3}), \d{2}:\d{2}$/,
  );
});

test("el filtro por sector queda en la URL y filtra la tabla", async ({ page }) => {
  await page.goto("/chile");
  const filtros = page.getByRole("navigation", { name: "Filtrar por sector" });
  await filtros.getByRole("link", { name: "Financiero" }).click();
  await expect(page).toHaveURL(/\/chile\?sector=Financiero$/);
  await expect(page.getByRole("region", { name: /Screener · Financiero/ })).toBeVisible();
  await filtros.getByRole("link", { name: "Todos" }).click();
  await expect(page).toHaveURL(/\/chile$/);
});

test("la descarga CSV entrega un archivo para Excel", async ({ request }) => {
  const respuesta = await request.get(
    "/api/cotizaciones?mercado=chile&periodo=1M&formato=csv&sector=Financiero",
  );
  expect(respuesta.status()).toBe(200);
  expect(respuesta.headers()["content-type"]).toContain("text/csv");
  expect(respuesta.headers()["content-disposition"]).toMatch(/andes-chile-1M-.*\.csv/);
  const texto = await respuesta.text();
  expect(texto.split("\r\n")[0]).toContain("Ticker;Nombre;Sector");
});

test("con fresco=1 la API entrega la misma forma, con o sin bolsa abierta", async ({ request }) => {
  const pedir = async (extra: string) => {
    const r = await request.get(`/api/cotizaciones?mercado=internacional&periodo=1D${extra}`);
    expect(r.status()).toBe(200);
    return (await r.json()) as { filas: { ticker: string; precio: number | null }[] };
  };
  const [normal, fresco] = [await pedir(""), await pedir("&fresco=1")];
  expect(Object.keys(fresco).sort()).toEqual(Object.keys(normal).sort());
  expect(fresco.filas.map((f) => f.ticker)).toEqual(normal.filas.map((f) => f.ticker));
  expect(fresco.filas.some((f) => f.precio !== null)).toBe(true);
});

test("/api/precios entrega solo precio y hora, y la CDN lo guarda 1 segundo", async ({
  request,
}) => {
  const r = await request.get("/api/precios?mercado=internacional");
  expect(r.status()).toBe(200);
  expect(r.headers()["cache-control"]).toContain("s-maxage=1");
  const json = (await r.json()) as { abierta: boolean; precios: Record<string, [number, string]> };
  expect(typeof json.abierta).toBe("boolean");
  const [precio, hora] = json.precios["AAPL"]!;
  expect(precio).toBeGreaterThan(0);
  expect(Number.isNaN(Date.parse(hora))).toBe(false);
});

test("EE.UU. muestra los ETF aparte y NVDL abre su ficha con el botón a Cumbre", async ({
  page,
}) => {
  await page.goto("/internacional");
  const etfs = page.getByRole("region", { name: /^ETFs populares/ });
  await expect(etfs.getByRole("heading", { name: "Apalancados" })).toBeVisible({ timeout: 30_000 });
  await etfs.locator('[data-accion="NVDL"]').click();
  const ficha = page.getByRole("dialog");
  await expect(ficha.getByText("Busca el doble del movimiento diario de Nvidia")).toBeVisible();
  await expect(ficha.getByRole("link", { name: "Agregar a Cumbre" })).toHaveAttribute(
    "href",
    /\/portafolio\?agregar=internacional%3ANVDL$/,
  );
  // Un ETF no es una empresa: sin capitalización ni P/U.
  await expect(ficha.getByText("Capitalización")).toHaveCount(0);
});

test("la sección de noticias explica cómo elige", async ({ page }) => {
  await page.goto("/chile");
  const noticias = page.getByRole("region", { name: "Noticias" });
  await expect(noticias.getByText(/Selección automática por reglas, no por IA/)).toBeVisible({
    timeout: 20_000,
  });
});

for (const [ruta, sector, ticker] of [
  ["/chile", "Retail", "FALABELLA"],
  ["/internacional", "Tecnología", "AAPL"],
] as const) {
  test(`en ${ruta} se elige un sector del plato y se abre la ficha de una acción`, async ({
    page,
  }) => {
    await page.goto(ruta);
    const mapa = page.getByRole("region", { name: "Mapa de calor" });
    await mapa.getByRole("link", { name: new RegExp(`^${sector}`) }).click();
    // La primera visita a una vista puede tardar: el servidor la calcula desde cero.
    await expect(page).toHaveURL(/\?sector=/, { timeout: 20_000 });

    // Con el teclado…
    await mapa.locator(`[data-accion="${ticker}"]`).press("Enter");
    const ficha = page.getByRole("dialog");
    await expect(ficha).toContainText(ticker);
    await expect(ficha.getByRole("link", { name: /Ver en Yahoo Finance/ })).toHaveAttribute(
      "href",
      new RegExp(`finance.yahoo.com/quote/${ticker}`),
    );
    // Cada ficha invita a llevar la acción a Cumbre (D53).
    await expect(ficha.getByRole("link", { name: "Agregar a Cumbre" })).toHaveAttribute(
      "href",
      new RegExp(`/portafolio\\?agregar=${ruta.slice(1)}%3A${ticker}$`),
    );
    await ficha.getByRole("button", { name: "Cerrar" }).click();
    await expect(ficha).toBeHidden();

    // …y tocando un bloque del plato.
    const lienzo = mapa.locator("canvas");
    await expect(lienzo).toBeVisible();
    await expect(async () => {
      const { width, height } = (await lienzo.boundingBox())!;
      await lienzo.click({ position: { x: width * 0.45, y: height * 0.5 } });
      await expect(ficha).toBeVisible({ timeout: 1000 });
    }).toPass();
    await ficha.getByRole("button", { name: "Cerrar" }).click();

    await mapa.getByRole("link", { name: "Volver" }).click();
    await expect(page).toHaveURL(new RegExp(`${ruta}$`));
  });
}

test("cambiar de periodo actualiza el titular del plato y queda en la URL", async ({ page }) => {
  await page.goto("/internacional");
  const mapa = page.getByRole("region", { name: "Mapa de calor" });
  await expect(mapa).toContainText("Wall Street");
  await page.getByRole("navigation", { name: "Periodo" }).getByRole("link", { name: /1M/ }).click();
  await expect(mapa).toContainText("en un mes");
  await expect(page).toHaveURL(/periodo=1M/, { timeout: 20_000 });
});
test("el dólar muestra cuántos pesos vale y su gráfico", async ({ page }) => {
  await page.goto("/chile");
  await expect(page.getByTestId("precio-dolar")).toHaveText(/^\$[\d.]+,\d{2}$/);
  await expect(page.getByRole("application", { name: /Dólar en pesos chilenos/ })).toBeVisible();
});
