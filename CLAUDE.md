@AGENTS.md

# Andes Screener: reglas del proyecto

- **Nunca inventar datos.** Ningún precio, variación, noticia o ticker ficticio en producción.
  Los mocks solo existen en `tests/`. Si una fuente falla: estado vacío honesto.
- Las llamadas a proveedores externos ocurren solo en el servidor, validadas con Zod.
- UI en español de Chile, neutro. Nombres del dominio en español (como en la especificación),
  commits en inglés con Conventional Commits.
- Tokens de color en `src/app/globals.css`; nunca colores sueltos de Tailwind (`zinc-…`).
  El acento de marca es `primary`; `accent` es el fondo de hover de shadcn.
- Cifras con `tabular-nums`. Formatos centralizados en `src/lib/format.ts` (Fase 1).
- Todo lo que lee la URL en un Client Component va dentro de `<Suspense>` (Cache Components).
- Antes de entregar: `pnpm check`, `pnpm build` y `pnpm test:e2e` en verde, y revisar en el
  navegador a 390 px y 1440 px.
- Registrar decisiones no triviales en `DECISIONS.md`.
