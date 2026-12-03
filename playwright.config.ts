import { defineConfig, devices } from "@playwright/test";

const PUERTO = Number(process.env.PORT ?? 3100);
const URL_BASE = process.env.E2E_BASE_URL ?? `http://localhost:${PUERTO}`;

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL: URL_BASE,
    trace: "retain-on-failure",
    locale: "es-CL",
    timezoneId: "America/Santiago",
  },
  projects: [
    {
      name: "escritorio",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1440, height: 900 },
        channel: process.env.CI ? undefined : "chrome",
      },
    },
    {
      name: "celular",
      use: {
        ...devices["Pixel 7"],
        viewport: { width: 390, height: 844 },
        channel: process.env.CI ? undefined : "chrome",
      },
    },
  ],
  // Contra el build de producción: es lo que verá la gente, no el servidor de desarrollo.
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: `pnpm start --port ${PUERTO}`,
        url: `${URL_BASE}/chile`,
        reuseExistingServer: !process.env.CI,
        timeout: 120_000,
      },
});
