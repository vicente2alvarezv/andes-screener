import { expect, test } from "@playwright/test";

test("desde Chile se llega a Futuros con un clic en el menú", async ({ page }) => {
  await page.goto("/chile");
  const menu = page.getByRole("navigation", { name: "Mercado" });
  await menu.getByRole("link", { name: /Futuros/ }).click();
  await expect(page).toHaveURL(/\/futuros$/);
  await expect(page.getByRole("heading", { level: 1, name: /Futuros/ })).toBeVisible();
  await expect(menu.getByRole("link", { name: /Futuros/ })).toHaveAttribute("aria-current", "page");
  await expect(page.getByText("¿Qué es esto?")).toBeVisible();
  await expect(page.locator('[data-indicador="ES=F"]')).toBeVisible();
});
