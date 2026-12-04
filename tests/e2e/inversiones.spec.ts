import { expect, test } from "@playwright/test";

test("armar una lista, ver su riesgo y que siga ahí al volver", async ({ page }) => {
  await page.goto("/chile");
  const menu = page.getByRole("navigation", { name: "Mercado" });
  await menu.getByRole("link", { name: /inversiones/i }).click();
  await expect(page).toHaveURL(/\/mis-inversiones$/);
  await expect(page.getByRole("heading", { name: "Cómo agregar acciones" })).toBeVisible();

  const buscador = page.getByLabel("Buscar una acción para agregarla");
  for (const [texto, ticker] of [
    ["falabella", "FALABELLA"],
    ["nvidia", "NVDA"],
    ["anthropic", "ANT"],
  ]) {
    await buscador.fill(texto!);
    await page.getByRole("button", { name: `${ticker}: agregar a Mis inversiones` }).click();
  }
  await buscador.fill("");
  await expect(page.getByRole("heading", { name: "3 acciones en tu lista" })).toBeVisible();

  // El riesgo aparece solo, y avisa qué acción es muy nueva para medirla.
  await expect(page.getByText("Partes iguales")).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText(/^Anthropic: lleva menos de un año/)).toBeVisible();
  await expect(page.getByText("Tus montos")).toHaveCount(0);
  await page.getByLabel("Cuánto tienes en Nvidia, en pesos").pressSequentially("1500000");
  await expect(page.getByLabel("Cuánto tienes en Nvidia, en pesos")).toHaveValue("1.500.000");
  await expect(page.getByText("Tus montos").first()).toBeVisible();

  await page.reload();
  await expect(page.getByLabel("Cuánto tienes en Nvidia, en pesos")).toHaveValue("1.500.000");
  await page.getByRole("button", { name: "Quitar Nvidia" }).click();
  await expect(page.getByRole("heading", { name: "2 acciones en tu lista" })).toBeVisible();
});

test("la lista de la persona no viaja al servidor", async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      "andes:inversiones",
      JSON.stringify([{ clave: "chile:FALABELLA", monto: 987654 }]),
    ),
  );
  const pedidos: string[] = [];
  page.on("request", (r) => pedidos.push(`${r.url()} ${r.postData() ?? ""}`));
  await page.goto("/mis-inversiones");
  await expect(page.getByText(/Beta/).first()).toBeVisible({ timeout: 30_000 });
  expect(pedidos.filter((p) => /FALABELLA|987654/.test(p))).toEqual([]);
});

test("agregar desde la ficha de una tecnológica en Futuros", async ({ page }) => {
  await page.goto("/futuros");
  await expect(page.locator('[data-indicador="ANT"]')).toContainText("Anthropic");
  const mapa = page.getByRole("region", { name: "Mapa de calor" });
  await mapa.getByRole("link", { name: /^Tecnológicas/ }).click();
  await mapa.locator('[data-futuro="NVDA"]').press("Enter");
  const ficha = page.getByRole("dialog");
  await ficha.getByRole("button", { name: "Agregar a Mis inversiones" }).click();
  await expect(ficha.getByRole("button", { name: /Quitar/ })).toBeVisible();
});
