import { expect, test } from "@playwright/test";

// Usa datos reales de la Superintendencia de Pensiones: si no responde, la página muestra su aviso
// y la prueba falla.
test("desde el menú se llega a las AFP, se cambia de fondo y se abre una AFP", async ({ page }) => {
  await page.goto("/chile");
  const menu = page.getByRole("navigation", { name: "Mercado" });
  await menu.getByRole("link", { name: /AFP/ }).click();
  await expect(page).toHaveURL(/\/afp$/);
  await expect(page.getByRole("heading", { level: 1, name: "AFP" })).toBeVisible();
  await expect(menu.getByRole("link", { name: /AFP/ })).toHaveAttribute("aria-current", "page");
  await expect(
    page.getByRole("heading", { level: 2, name: "Cómo funcionan los fondos A a E" }),
  ).toBeVisible();

  await page
    .getByRole("group", { name: "Fondo", exact: true })
    .getByRole("button", { name: "Fondo A" })
    .click();
  await expect(page).toHaveURL(/fondo=A/);
  await expect(
    page.getByRole("heading", { level: 2, name: "Las 7 AFP en el fondo A" }),
  ).toBeVisible();
  await expect(page.getByRole("list", { name: "Fondo A por AFP" }).getByRole("link")).toHaveCount(
    7,
  );

  await page
    .getByRole("list", { name: "AFP", exact: true })
    .getByRole("link", { name: /Habitat/ })
    .click();
  await expect(page).toHaveURL(/\/afp\/habitat$/);
  await expect(page.getByRole("heading", { level: 1, name: "AFP Habitat" })).toBeVisible();
  for (const fondo of ["A", "B", "C", "D", "E"]) {
    await expect(
      page.getByRole("heading", { level: 2, name: new RegExp(`Fondo ${fondo}`) }),
    ).toBeVisible();
  }
  await expect(page.getByText(/Superintendencia de Pensiones/).first()).toBeVisible();
});

test("arriba se elige tu AFP y tu fondo y se ve su puesto entre las 7", async ({ page }) => {
  await page.goto("/afp");
  const tuAfp = page.getByRole("region", { name: "¿En qué AFP estás?" });
  await tuAfp
    .getByRole("group", { name: "Tu AFP" })
    .getByRole("button", { name: "Habitat" })
    .click();
  await tuAfp.getByRole("group", { name: "Tu fondo" }).getByRole("button", { name: "A" }).click();
  await expect(tuAfp.getByText(/Fondo A de Habitat, rentabilidad real en 12 meses/)).toBeVisible();
  await expect(tuAfp.getByText(/Puesto \d de 7 entre las AFP en el fondo A/)).toBeVisible();
  const puestos = tuAfp.getByRole("list", { name: "Puesto de cada AFP en tu fondo A" });
  await expect(puestos.getByRole("listitem")).toHaveCount(7);
  await expect(puestos.locator("[aria-current]")).toContainText("Habitat");
  await tuAfp.getByRole("link", { name: "Ver todo de Habitat" }).click();
  await expect(page).toHaveURL(/\/afp\/habitat$/);
});

test("una AFP que no existe muestra la página de no encontrado", async ({ page }) => {
  await page.goto("/afp/otra");
  await expect(page.getByText("Página no encontrada")).toBeVisible();
});

test("la API de AFP responde 404 para una AFP desconocida", async ({ request }) => {
  const respuesta = await request.get("/api/afp?afp=otra");
  expect(respuesta.status()).toBe(404);
});
