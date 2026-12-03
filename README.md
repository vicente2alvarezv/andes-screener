# Andes Screener

**Todo lo que se movió hoy en la bolsa chilena y en Wall Street, en una pantalla, con contexto.**

Andes es un screener de acciones con dos mercados en páginas separadas, Chile (Bolsa de
Santiago, MSCI IPSA) e Internacional (mayores empresas del S&P 500 y Nasdaq), con mapa de
calor por sector, rankings, tabla filtrable, indicadores y noticias, todo controlado por un
selector de periodo global.

> **Estado:** en construcción, Fase 0 de 7 completa (estructura, diseño base y navegación).
> Todavía no muestra datos de mercado. Ver [`PLAN.md`](PLAN.md).

## Principios

- **Ningún dato inventado.** Si una fuente no responde, la interfaz lo dice.
- **Retrasos honestos.** Cada cifra indica de qué fuente viene y con cuánto retraso.
- **Las llamadas a proveedores ocurren solo en el servidor**, validadas y cacheadas.

## Stack

| Capa                      | Tecnología                                                                                    |
| ------------------------- | --------------------------------------------------------------------------------------------- |
| Framework                 | Next.js 16 (App Router, Cache Components, Partial Prefetching), React 19, TypeScript estricto |
| Estilos                   | Tailwind CSS 4, shadcn/ui (Radix) con tokens propios en OKLCH                                 |
| Datos (próximas fases)    | Supabase (Postgres + RLS), Zod, TanStack Query y Table                                        |
| Gráficos (próximas fases) | D3 (`d3-hierarchy`), TradingView Lightweight Charts, SVG propio                               |
| Calidad                   | Vitest, Playwright, ESLint, Prettier                                                          |
| Deploy                    | Vercel + GitHub Actions para jobs programados                                                 |

## Correrlo localmente

Requisitos: Node.js 24 y pnpm (vía `corepack enable`).

```bash
pnpm install
cp .env.example .env.local   # aún no se necesita ninguna variable
pnpm dev                     # http://localhost:3000
```

| Comando                     | Qué hace                                           |
| --------------------------- | -------------------------------------------------- |
| `pnpm dev`                  | Servidor de desarrollo                             |
| `pnpm build` / `pnpm start` | Build y servidor de producción                     |
| `pnpm check`                | Tipos, lint, formato y tests unitarios             |
| `pnpm test:e2e`             | Pruebas de navegador (requiere `pnpm build` antes) |

Atajos: `C` abre Chile e `I` abre Internacional.

## Estructura

```
src/
  app/            rutas: /chile, /internacional, /acerca y proxy.ts
  components/     layout (header, selector de mercado), mercado, ui
  config/         nombre del sitio, mercados y periodos
  lib/            lógica pura (estado en la URL, atajos)
tests/
  unit/           Vitest
  e2e/            Playwright (escritorio 1440 px y celular 390 px)
```

Decisiones técnicas y su razón: [`DECISIONS.md`](DECISIONS.md).

---

Información referencial con fines educativos. No constituye recomendación de inversión.
Los datos pueden tener retraso.
