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

test("la sección de noticias explica cómo elige", async ({ page }) => {
  await page.goto("/chile");
  const noticias = page.getByRole("region", { name: "Noticias" });
  await expect(noticias.getByText(/Selección automática por reglas, no por IA/)).toBeVisible({
    timeout: 20_000,
  });
});
