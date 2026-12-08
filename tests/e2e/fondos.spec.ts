import { expect, test } from "@playwright/test";

// Con el servidor recién encendido, /fondos no termina de cargar hasta que llega el ranking, que
// la primera vez pide ~430 fondos a la AAFM (D48). La galería se ve antes, pero `goto` espera todo.
test.describe.configure({ timeout: 150_000 });

// Usa la cartera real de la CMF: si la CMF no responde, la galería muestra su aviso y la prueba falla.
test("desde el menú se llega a la galería de fondos, se busca uno y se abre su ficha", async ({
  page,
}) => {
  await page.goto("/chile");
  const menu = page.getByRole("navigation", { name: "Mercado" });
  await menu.getByRole("link", { name: /Fondos/ }).click();
  await expect(page).toHaveURL(/\/fondos$/);
  await expect(page.getByRole("heading", { level: 1, name: "Fondos mutuos" })).toBeVisible();
  await expect(menu.getByRole("link", { name: /Fondos/ })).toHaveAttribute("aria-current", "page");
  // Con el servidor recién encendido baja la cartera de la CMF y espera hasta 4 s a la AAFM.
  await expect(page.getByText(/Cartera al \d+ de \w+ de \d{4}/)).toBeVisible({ timeout: 30_000 });

  await page.getByRole("searchbox", { name: "Buscar fondo mutuo" }).fill("it now ipsa");
  await expect(page).toHaveURL(/q=it/);
  await page.getByRole("link", { name: /ETF It Now MSCI IPSA/ }).click();

  await expect(page).toHaveURL(/\/fondos\/9019$/);
  await expect(page.getByRole("heading", { level: 1, name: /ETF It Now MSCI IPSA/ })).toBeVisible();
  await expect(
    page.getByRole("group", { name: /Mapa de calor de las acciones/ }).first(),
  ).toBeAttached();
  await expect(page.getByRole("region", { name: "En qué invierte" })).toBeVisible();
});

test("un fondo de acciones muestra la ficha y, más abajo, la comparación con el IPSA", async ({
  page,
}) => {
  await page.goto("/fondos");
  // La primera tarjeta del grupo "Acciones chilenas" es el fondo con más acciones chilenas.
  await page.getByRole("list", { name: "Fondos", exact: true }).getByRole("link").first().click();
  await expect(page).toHaveURL(/\/fondos\/\d+$/);
  await expect(
    page.getByRole("region", { name: "Cómo les ha ido a sus acciones chilenas" }),
  ).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: "Contra el IPSA" })).toBeVisible();
  await expect(page.getByText(/de su reparto en común con el IPSA/)).toBeVisible();
});

test("un fondo cuya administradora aún no informa el último mes igual se encuentra", async ({
  page,
}) => {
  // Security Gold (RUN 8118, hoy de BICE) faltaba porque BICE informó noviembre tarde (D47).
  await page.goto("/fondos");
  await page.getByRole("searchbox", { name: "Buscar fondo mutuo" }).fill("security gold");
  await page.getByRole("link", { name: /Security Gold/ }).click();
  await expect(page).toHaveURL(/\/fondos\/8118$/);
  await expect(page.getByRole("heading", { level: 1, name: /Security Gold/ })).toBeVisible();
});

test("el mapa de un fondo cambia de periodo y lo guarda en la URL", async ({ page }) => {
  await page.goto("/fondos/9019");
  const periodos = page.getByRole("group", { name: "Periodo del mapa" });
  await periodos.getByRole("button", { name: "6 meses" }).click();
  await expect(page).toHaveURL(/periodo=6M/);
  await expect(page.getByText(/sus acciones chilenas en seis meses/)).toBeVisible();
  await expect(page.getByText(/últimas 126 sesiones/)).toBeVisible();
  await periodos.getByRole("button", { name: "1 semana" }).click();
  await expect(page).toHaveURL(/periodo=1S/);
});

/** La última cifra "+10,84%" o "−0,87%" de una fila → 10.84 o -0.87. */
function porcentaje(texto: string): number {
  const cifras = texto.match(/[+−-]?\d[\d.]*,\d+\s*%/g) ?? [];
  const ultima = cifras.at(-1) ?? "NaN";
  return Number(
    ultima
      .replace("−", "-")
      .replace(/[.\s%]/g, "")
      .replace(",", "."),
  );
}

test("el ranking de fondos cambia de periodo y de tipo, y queda ordenado", async ({ page }) => {
  await page.goto("/fondos");
  const ranking = page.getByRole("region", { name: "Los que más rentaron" });
  await expect(ranking).toBeVisible({ timeout: 120_000 });
  await ranking.getByRole("button", { name: "6 meses" }).click();
  await ranking.getByRole("button", { name: "Acciones chilenas" }).click();
  await expect(ranking.getByRole("button", { name: "6 meses" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  // Los 3 primeros van en el podio y del 4 en adelante, en la lista.
  const podio = ranking.getByRole("list", { name: "Podio del ranking" }).getByRole("link");
  const resto = ranking.getByRole("list", { name: "Ranking de fondos" }).getByRole("link");
  await expect(podio).toHaveCount(3);
  const valores = [...(await podio.allTextContents()), ...(await resto.allTextContents())].map(
    porcentaje,
  );
  expect(valores.every(Number.isFinite)).toBe(true);
  expect(valores.length).toBeGreaterThan(3);
  expect(valores).toEqual([...valores].sort((a, b) => b - a));
  await podio.first().click();
  await expect(page).toHaveURL(/\/fondos\/\d+$/);
});

test("un fondo de bonos muestra cuánto rentó y cómo es su deuda", async ({ page }) => {
  await page.goto("/fondos/8118");
  const renta = page.getByRole("region", { name: "Cuánto ha rentado" });
  await expect(renta.getByRole("img", { name: /Rentabilidad acumulada/ })).toBeVisible({
    timeout: 60_000,
  });
  await expect(renta.getByText(/rentó el fondo en 1 año \(serie A\)/)).toBeVisible();
  await renta.getByRole("button", { name: "6 meses" }).click();
  await expect(renta.getByText(/rentó el fondo en 6 meses/)).toBeVisible();
  const deuda = page.getByRole("region", { name: "Cómo es su deuda" });
  await expect(deuda.getByText("Quién emite")).toBeVisible();
  await expect(deuda.getByText("En UF", { exact: true })).toBeVisible();
  await expect(page.getByText("Bono de la Tesorería en UF").first()).toBeVisible();
  // Sin acciones chilenas no hay panel de mapa vacío.
  await expect(page.getByRole("region", { name: /acciones chilenas/ })).toHaveCount(0);
});

test("el botón Buscar mi fondo lleva al buscador y Fondos invita a Mis inversiones", async ({
  page,
}) => {
  await page.goto("/fondos");
  const buscador = page.getByRole("searchbox", { name: "Buscar fondo mutuo" });
  // Con el servidor recién encendido, la galería (y su buscador) llega después del título.
  await expect(buscador).toBeAttached({ timeout: 30_000 });
  await page.getByRole("button", { name: "Buscar mi fondo" }).click();
  await expect(buscador).toBeFocused();
  const aviso = page.getByRole("complementary", { name: "Mis inversiones" });
  await expect(aviso.getByRole("link", { name: /Ir a Mis inversiones/ })).toHaveAttribute(
    "href",
    /\/portafolio$/,
  );
});

test("al tocar un bono se explica qué es, sin inventar su rentabilidad", async ({ page }) => {
  await page.goto("/fondos/8118");
  // Cumbre acepta fondos por RUN, solo dígitos (CUMBRE_ACEPTA_FONDOS).
  await expect(
    page.getByRole("link", { name: "Agregar a mi portafolio en Cumbre" }),
  ).toHaveAttribute("href", "https://andes-portafolio.vercel.app/portafolio?agregar=fondo%3A8118");
  const lista = page.getByRole("region", { name: "Sus 10 inversiones más grandes" });
  await lista
    .getByRole("button", { name: /Bono de la Tesorería en UF/ })
    .first()
    .click();
  const dialogo = page.getByRole("dialog", { name: "Bono de la Tesorería en UF" });
  await expect(dialogo.getByText(/reajusta con la inflación/)).toBeVisible();
  await expect(dialogo.getByText(/no mostramos su rentabilidad/)).toBeVisible();
  await dialogo.getByRole("button", { name: "Cerrar" }).click();
  await expect(dialogo).toBeHidden();
});

test("en celular, un ETF del fondo se explica con su rentabilidad y nada se sale de la pantalla", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/fondos/8054");
  const lista = page.getByRole("region", { name: "Sus 10 inversiones más grandes" });
  await lista.getByRole("button", { name: /Ishares Msci Taiwan Etf/ }).click();
  const dialogo = page.getByRole("dialog", { name: "Ishares Msci Taiwan Etf" });
  await expect(
    dialogo.getByText("ETF que sigue acciones de Taiwán", { exact: false }),
  ).toBeVisible();
  await expect(dialogo.getByText(/Fuente: Yahoo Finance \(EWT\)/)).toBeVisible();
  const anchos = await page.evaluate(() => [
    document.documentElement.scrollWidth,
    document.documentElement.clientWidth,
  ]);
  expect(anchos[0]).toBeLessThanOrEqual(anchos[1]!);
});

test("Chile, EE.UU. y Futuros invitan a Mis inversiones", async ({ page }) => {
  for (const ruta of ["/chile", "/internacional", "/futuros"]) {
    await page.goto(ruta);
    await expect(
      page
        .getByRole("complementary", { name: "Mis inversiones" })
        .getByRole("link", { name: /Ir a Mis inversiones/ }),
    ).toBeVisible();
  }
});

test("un RUN que no existe muestra la página de no encontrado", async ({ page }) => {
  await page.goto("/fondos/1");
  await expect(page.getByText("Página no encontrada")).toBeVisible();
});
