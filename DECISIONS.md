# Decisiones técnicas

Registro de decisiones tomadas durante el desarrollo, con su razón. Las marcadas
con **(aprobada)** se consultaron con la persona a cargo del proyecto.

## Datos

### D1 · Yahoo Finance como fuente principal de precios **(aprobada, 2026-12-03)**

- Se usa `yahoo-finance2` (no oficial) detrás de la interfaz `MarketDataProvider`.
- Razón: es la única fuente gratuita verificada que cubre la Bolsa de Santiago con históricos
  ajustados de 5 años, capitalización, P/U, dividend yield y beta. Finnhub, Twelve Data, FMP y
  Alpha Vantage no cubren Santiago en su plan gratuito o tienen límites inviables.
- Riesgos: sin SLA, sus términos no autorizan uso automatizado (proyecto educativo, no comercial).
  Mitigación: caché agresivo, límites de frecuencia y un proveedor intercambiable.
- Plan B si falla: EODHD "All World" (US$19,99/mes), a confirmar cobertura de Santiago.
- Retraso declarado por Yahoo: 20 min Santiago, 15 min EE.UU. Se muestra tal cual en la UI.

### D2 · El índice chileno es el MSCI IPSA **(aprobada, 2026-12-03)**

- Desde el 1 sep 2026 el IPSA lo administra MSCI: ya no tiene 30 componentes fijos, pondera por
  free float y se revisa cada trimestre. El universo se carga desde la composición oficial vigente.
- Yahoo ya no tiene `^IPSA`; el índice está como `MXIPSAPC.SN` (sin dividendos), pero **sin
  histórico diario**. Primero se buscará una descarga oficial; si no existe, Andes guarda sus
  propios cierres diarios desde el primer día y muestra "—" en los periodos que aún no tienen datos.
  No se reconstruye el índice por cuenta propia (los pesos free float no son públicos en detalle).

### D3 · Dólar y UF desde la API de la CMF, mindicador.cl como respaldo

- mindicador.cl respondió 500 el 2026-12-03: no puede ser la única fuente.
- El cobre se toma de Yahoo `HG=F` (futuro COMEX, USD/lb) y se rotula como tal.

### D4 · Variaciones por periodo en sesiones bursátiles

- 1S = 5 sesiones, 1M = 21, 3M = 63, 1A = 252. YTD = último cierre del año anterior.
- Razón: un criterio por sesiones evita ambigüedades con fines de semana y feriados y es el más
  común en terminales. Se documentará en `/acerca`.

### D5 · Dividend yield desde el campo `dividendYield` de Yahoo

- `trailingAnnualDividendYield` trae valores inconsistentes (Copec: 0,002 %).

### D6 · Jobs programados con GitHub Actions

- El cron gratuito de Vercel (Hobby) corre solo una vez al día y con ±59 min de precisión.
- Las cotizaciones no usan cron: se piden a demanda con caché que se revalida.
- El cierre diario lo dispara un workflow programado que llama a `/api/jobs/*` con `CRON_SECRET`.
  De paso evita que Supabase (plan gratuito) pause el proyecto por inactividad.

### D20 · Cinco funcionalidades diferenciadoras **(aprobada, 2026-12-03)**

- Mapa de sorpresas, descomposición del movimiento, lente CLP · USD · UF, puente Santiago–Nueva
  York y máquina del tiempo. Costo cero, sin IA, con cálculos puros en `src/lib/calculos/`.
  Fase de cada una en `PLAN.md`.

### D21 · Convenciones de los cálculos

- Las variaciones son fracciones (`0.0124`); el porcentaje es cosa de `format.ts`.
- Las sesiones se cuentan en la serie de cada acción. Sin datos o sin historia suficiente, los
  cálculos devuelven un motivo (`historia-insuficiente`, `sin-datos`…), nunca un número aproximado.
- Sorpresa: `z = ln(P_fin/P_base) / (σ_d·√n)`, con σ_d de las 60 sesiones previas al periodo
  (mínimo 40 retornos, sin días de volumen 0) para que el propio movimiento no infle la vara.
- Lente de moneda: se convierte la serie, no la variación, con `CLP=X` (no el dólar observado, que
  refleja el día hábil anterior) y cruce as-of de máximo 3 días hábiles. Las sesiones sin tipo de
  cambio válido quedan fuera; nunca se interpola.

### D7 · Horario de la Bolsa de Santiago pendiente de confirmación oficial

- Cambió de plataforma (Nasdaq Eqlipse) el 20 jul 2026. Yahoo informa pre-apertura 09:00–09:30
  y rueda 09:30–17:00; guías anteriores dicen 09:30–16:00. Queda en configuración editable.

## Arquitectura

### D8 · Node 24 LTS y pnpm

- Vitest 5 y jsdom 31 requieren Node ≥ 24.15. `package.json` fija `engines.node = 24.x`,
  que es lo que usará Vercel.

### D9 · Next.js 16 con Cache Components y Partial Prefetching

- Las páginas se prerenderizan como un "shell" estático y lo dinámico llega por streaming.
  Los datos se cachearán con `"use cache"` + `cacheLife`, no con fetch sueltos.
- Cualquier componente que lee la URL (`useSearchParams`) va dentro de `<Suspense>`.

### D10 · Estado en la URL, con valores por defecto implícitos

- `?periodo=` guarda el periodo; `1D` no se escribe para que los enlaces queden limpios.
- Al cambiar de mercado se conservan solo `periodo` y `vista`. Los filtros (sector, orden…)
  no se arrastran porque cada mercado tiene sus propios sectores y empresas.

### D11 · "/" redirige al último mercado con `proxy.ts`

- Se guarda una cookie `andes_mercado` al visitar un mercado. Leerla en `proxy.ts` (antes
  "middleware") mantiene todas las páginas estáticas; leerla en la página las volvería dinámicas.

### D12 · Selectores de mercado y periodo hechos con enlaces

- Cada opción es una URL real: se puede compartir, abrir en otra pestaña y funciona sin JS.
  Se marcan con `aria-current="page"` en vez de usar el patrón ARIA de pestañas.
- Columnas de igual ancho: el indicador activo se desliza con `translateX`, sin medir el DOM.

### D13 · Atajos de teclado

- `C` e `I` se ignoran con modificadores (para no pisar Ctrl+C / Cmd+I), con la tecla mantenida
  y cuando el foco está en un campo editable. Lógica pura en `src/lib/atajos.ts`, con tests.

## Diseño

### D14 · Tokens propios sobre shadcn/ui

- Tokens semánticos del brief (`--bg`, `--surface`, `--surface-2`, `--border`, `--text`,
  `--text-muted`, `--positive`, `--negative`, `--neutral`, `--accent`) en OKLCH.
- Contraste de texto verificado en ambos temas: todas las combinaciones de texto superan 4,5:1.
- shadcn usa el nombre `accent` para fondos de hover; por eso el acento de marca se expone en
  Tailwind como `primary`.

### D15 · Tema oscuro por defecto, guardado en localStorage

- Atributo `data-theme` en `<html>` y un script en línea que lo aplica antes del primer pintado
  (sin destello). No se usa cookie para no volver dinámicas las páginas.

### D16 · Tipografía provisional: Inter + JetBrains Mono

- Inter para la interfaz y JetBrains Mono para cifras de tablas, ambas con `tabular-nums`.
  Pendiente de confirmar mostrando alternativas.

### D17 · Banderas en SVG

- Windows no dibuja los emojis de bandera (muestra "CL"). Chile usa una bandera en SVG e
  Internacional un ícono de globo.

### D18 · Secciones pendientes honestas, no skeletons

- Mientras no hay datos, cada sección muestra un panel "Fase N" con lo que contendrá.
  Un skeleton sugeriría que algo está cargando, y no es así.

### D19 · Formato de cifras

- "mil millones" y "billones" (10¹²) en ambos mercados: `$8,3 billones`, `US$ 2,9 billones`.
- Variaciones con signo y dos decimales y signo menos tipográfico: `+1,24%`, `−0,87%`.

## Convenciones de código

- Nombres del dominio en español, como en la especificación (`calcularVariacion`,
  `SelectorPeriodo`); términos técnicos genéricos en inglés. Commits en inglés (Conventional Commits).
