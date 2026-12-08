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

## Cómo trabajar con la persona (pedido el 2026-12-07, vale también para Cumbre)

1. **Aplica los cambios sin preguntar.** Cuando la persona pide o comenta algo, hazlo
   directamente, sin mostrar antes alternativas para elegir, salvo que de verdad no se pueda
   decidir sin ella.
   **Publicar (push a `main`) se hace sin preguntar** (la persona lo pidió el 2026-12-08: "no me vas
   a preguntar nunca más si necesitas publicar algo… No quiero que me preguntes", y lo confirmó en la
   sesión de Andes). Cuando el trabajo esté listo y las pruebas pasen: trae lo último de `main`,
   publica, revisa el sitio publicado y cuéntalo en el punteo. No dejes cambios sin publicar
   esperando su sí. Nunca publiques trabajo ajeno sin commit (por ejemplo, lo que otra sesión
   tenga a medias en `C:\Users\vicho\dev\andes-screener`).
2. **Al terminar, un punteo de todo lo que cambiaste:** qué cambió y dónde se ve, en español de
   Chile con tuteo y sin jerga, incluyendo lo que no quedó hecho o no se probó.
3. **Antes de trabajar, revisa lo que cambiaron otras sesiones:** `git fetch` y `git log` en este
   repo y en `C:\Users\vicho\dev\cumbre`, y el sitio publicado (andes-screener.vercel.app y
   andes-portafolio.vercel.app). Revisa si algo de eso afecta lo tuyo.
