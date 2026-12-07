import { expect, test } from "@playwright/test";
import { CUMBRE_URL } from "../../src/config/mercados";

test("Mis inversiones lleva a Cumbre", async ({ page }) => {
  await page.goto("/chile");
  const menu = page.getByRole("navigation", { name: "Mercado" });
  await expect(menu.getByRole("link", { name: /inversiones|invertir/i })).toHaveAttribute(
    "href",
    `${CUMBRE_URL}/portafolio`,
  );
});

test("los enlaces antiguos a /mis-inversiones redirigen a Cumbre", async ({ request }) => {
  const respuesta = await request.get("/mis-inversiones?guia=1", { maxRedirects: 0 });
  expect(respuesta.status()).toBe(307);
  expect(respuesta.headers()["location"]).toBe(`${CUMBRE_URL}/portafolio?guia=1`);
});

test("la ficha de una tecnológica en Futuros la manda a Cumbre", async ({ page }) => {
  await page.goto("/futuros");
  await expect(page.locator('[data-indicador="ANT"]')).toContainText("Anthropic");
  const mapa = page.getByRole("region", { name: "Mapa de calor" });
  await mapa.getByRole("link", { name: /^Tecnológicas/ }).click();
  await mapa.locator('[data-futuro="NVDA"]').press("Enter");
  const ficha = page.getByRole("dialog");
  await expect(
    ficha.getByRole("link", { name: "Agregar a mi portafolio en Cumbre" }),
  ).toHaveAttribute("href", `${CUMBRE_URL}/portafolio?agregar=internacional%3ANVDA`);
});
