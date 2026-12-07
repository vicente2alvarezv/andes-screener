import { expect, test, type Page } from "@playwright/test";

const selectorMercado = (page: Page) => page.getByRole("navigation", { name: "Mercado" });
const selectorPeriodo = (page: Page) => page.getByRole("navigation", { name: "Periodo" });

async function sinScrollHorizontal(page: Page) {
  const desborde = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(desborde, "la página no debe correrse hacia el lado").toBeLessThanOrEqual(0);
}

test("la raíz lleva a Chile la primera vez", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/chile$/);
  await expect(page.getByRole("heading", { level: 1, name: "Mercado chileno" })).toBeVisible();
});

test("la raíz recuerda el último mercado visitado", async ({ page }) => {
  await page.goto("/internacional");
  await expect(
    selectorMercado(page).getByRole("link", { name: /EE\.UU\.|Estados Unidos/ }),
  ).toHaveAttribute("aria-current", "page");
  await page.goto("/");
  await expect(page).toHaveURL(/\/internacional$/);
});

test("cambiar de mercado con un clic conserva el periodo", async ({ page }) => {
  await page.goto("/chile?periodo=1M");
  await expect(selectorPeriodo(page).getByRole("link", { name: /1 mes/ })).toHaveAttribute(
    "aria-current",
    "page",
  );

  await selectorMercado(page)
    .getByRole("link", { name: /EE\.UU\.|Estados Unidos/ })
    .click();
  await expect(page).toHaveURL(/\/internacional\?periodo=1M$/);
  await expect(
    page.getByRole("heading", { level: 1, name: "Mercado de Estados Unidos" }),
  ).toBeVisible();
  await expect(selectorPeriodo(page).getByRole("link", { name: /1 mes/ })).toHaveAttribute(
    "aria-current",
    "page",
  );
});

test("las teclas C e I cambian de mercado y conservan el periodo", async ({ page, isMobile }) => {
  test.skip(isMobile, "los atajos de teclado son para escritorio");
  await page.goto("/chile?periodo=YTD");
  await expect(page.getByRole("heading", { level: 1, name: "Mercado chileno" })).toBeVisible();

  await page.keyboard.press("i");
  await expect(page).toHaveURL(/\/internacional\?periodo=YTD$/);
  await page.keyboard.press("c");
  await expect(page).toHaveURL(/\/chile\?periodo=YTD$/);
});

test("el selector de periodo actualiza la URL", async ({ page }) => {
  await page.goto("/chile");
  await selectorPeriodo(page)
    .getByRole("link", { name: /3 meses/ })
    .click();
  await expect(page).toHaveURL(/\/chile\?periodo=3M$/);
  await selectorPeriodo(page).getByRole("link", { name: /1 día/ }).click();
  await expect(page).toHaveURL(/\/chile$/);
});

test("el tema claro se recuerda al recargar", async ({ page }) => {
  await page.goto("/chile");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.getByRole("button", { name: "Cambiar a tema claro" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
});

for (const ruta of [
  "/chile",
  "/internacional",
  "/futuros",
  "/fondos",
  "/fondos/8142",
  "/afp",
  "/afp/habitat",
  "/acerca",
]) {
  test(`${ruta} no tiene desplazamiento horizontal`, async ({ page }) => {
    await page.goto(ruta);
    await sinScrollHorizontal(page);
  });
}
