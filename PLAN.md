# Plan de Andes Screener

> Especificación completa: brief original (no versionado). Este archivo resume alcance,
> riesgos, fases y pendientes. Las decisiones con su razón están en `DECISIONS.md`.

## Qué es

Un screener de acciones de la Bolsa de Santiago (`/chile`) y de las mayores empresas de EE.UU.
(`/internacional`): mapa de calor por sector, rankings, tabla filtrable, indicadores y noticias,
con un selector de periodo global (1D, 1S, 1M, 3M, YTD, 1A). Pensado como proyecto de portafolio.

**Regla #1: ningún dato inventado.** Si una fuente falla, la interfaz lo dice.

## Riesgos verificados (2026-12-03)

| Riesgo                                | Estado                                                         | Cómo lo rodeamos                                                             |
| ------------------------------------- | -------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| Fuente de precios gratuita para Chile | Solo Yahoo (no oficial) cubre Santiago gratis                  | Interfaz `MarketDataProvider`, caché, plan B pagado (EODHD)                  |
| Histórico del IPSA                    | Yahoo no tiene histórico diario del MSCI IPSA                  | Buscar descarga oficial; si no, serie propia desde el primer cierre guardado |
| Composición del IPSA                  | Pasó a MSCI el 1 sep 2026, sin número fijo de acciones         | Cargar la lista oficial vigente en la Fase 1                                 |
| mindicador.cl                         | Respondió 500 el 2026-12-03                                    | UF desde la tabla oficial del SII (D26)                                      |
| Horario Bolsa de Santiago             | Nueva plataforma desde jul 2026; horario oficial no confirmado | Configuración editable; confirmar con circular oficial                       |
| Cron gratuito de Vercel               | Solo 1 vez al día, ±59 min                                     | GitHub Actions para jobs                                                     |
| Hechos esenciales CMF                 | No hay API oficial                                             | Enlace directo a la CMF en la ficha                                          |

### Fuentes probadas en vivo

| Fuente                       | Resultado                                                                                             |
| ---------------------------- | ----------------------------------------------------------------------------------------------------- |
| Yahoo `v8/chart`             | OK para `.SN` y EE.UU.; 5 años de cierres ajustados (`SQM-B.SN`: 1.245 sesiones)                      |
| Yahoo `v7/quote` (con crumb) | OK: capitalización, P/U, dividend yield, 52 semanas; retraso declarado 20 min (SGO) / 15 min (EE.UU.) |
| API CMF                      | Activa (responde 422 sin key)                                                                         |
| mindicador.cl                | 500 Internal Server Error                                                                             |
| RSS Chile                    | DF, La Tercera, La Tercera Pulso, Ex-Ante: OK. Emol, BioBio, El Mostrador, CNN Chile: sin feed válido |
| RSS EE.UU.                   | MarketWatch, CNBC: OK. WSJ Markets: abandonado (último ítem ene 2025)                                 |

## Fases

- [x] **Fase 0 · Setup**: Next.js 16 + TS estricto + Tailwind 4 + shadcn/ui, tokens y temas,
      header con selector de mercado, atajos C/I, selector de periodo en la URL, tests y docs.
- [ ] **Fase 1 · Datos de Chile**: Supabase (esquema + RLS), universo MSCI IPSA verificado,
      proveedor Yahoo con Zod y caché, backfill de 5 años, series `CLP=X`, UF y `HG=F`.
  - [x] Formatos (`src/lib/format.ts`) y cálculos puros con tests: `calcularVariacion`,
        `resolverFechaBase`, cruce as-of, volatilidad, sorpresa, volumen relativo y monedas.
  - [x] Universo de 31 emisores verificado en Yahoo, proveedor con Zod y caché de 2 min,
        reparación de días congelados (D22) y `GET /api/cotizaciones?mercado=chile&periodo=…`
        con variación, sorpresa y volumen relativo reales para los 6 periodos (lente USD incluido).
  - [ ] Supabase: esquema, RLS, backfill de 5 años y series `CLP=X`, UF y `HG=F`.
- [ ] **Fase 2 · Página Chile**: estado del mercado, indicadores, heatmap, rankings, tabla, refresco.
      Idea 1 (mapa de sorpresas, `?color=sigma`) e idea 3 en Chile (`?moneda=clp|usd|uf`).
  - [x] Barra de estado, tira de indicadores (MSCI IPSA, dólar, cobre; UF sin fuente), mapa de
        calor por sector con modo σ, lista por sector en celular, rankings con "lo inusual",
        tabla ordenable por URL y refresco cada 2 min con el mercado abierto.
  - [x] Hora de actualización visible, 9 indicadores verificados (UF oficial del SII), filtro por
        sector y exportar CSV.
  - [ ] Más filtros (capitalización, variación, P/U, dividendo), selector de columnas, tooltip
        enriquecido y selector de moneda en la interfaz (la API ya acepta `moneda=usd|uf`).
- [ ] **Fase 3 · Página de EE.UU.**: ~100 mayores del S&P 500 con sectores GICS. Series
      `^GSPC`, ETF sectoriales y `^TNX`. Idea 3 en EE.UU. e idea 4 (puente Santiago–NY).
  - [x] Universo, indicadores, mapa de calor, rankings, noticias y tabla con datos reales (D30).
  - [ ] ETF sectoriales, selector de moneda e idea 4.
- [ ] **Fase 4 · Noticias**: ingesta RSS, deduplicación y etiquetado conservador de tickers.
  - [x] Chile: DF, Pulso y Cooperativa con caché de 5 min, agrupación de la misma noticia, top 5
        por reglas con su razón y últimas noticias (D27).
  - [ ] Guardar en Supabase (historial y noticias por empresa) y feeds de EE.UU.
- [ ] **Fase 5 · Ficha de acción** (primera versión lista, D31) y buscador global (Cmd/Ctrl+K). Idea 2 (descomposición del
      movimiento, `?color=propio`, columnas β) y panel ADR.
- [ ] **Fase 5B · Máquina del tiempo** (idea 5): `?fecha=`, `?desde=`/`?hasta=`, eventos
      verificados y reproducción del mapa sin saltos de layout.
- [ ] **Fase 6 · IA**: screener en lenguaje natural, "¿Por qué se movió?" (sobre la parte propia
      de la idea 2), resumen del día. Requiere aprobar el costo de la API.
- [ ] **Fase 7 · Pulido y deploy** en Vercel, Lighthouse, E2E, README para reclutadores.

## Pendientes explícitos

- Confirmar si la revisión del MSCI IPSA vigente desde el 1 dic 2026 cambió la nómina (D23).
- Crear el proyecto de Supabase (Fase 1).
- Solicitar la API key de la CMF (Fase 2).
- API key de Anthropic con saldo (Fase 6). Sin ella, la app funciona sin IA.
- Confirmar el horario oficial de la Bolsa de Santiago y la composición vigente del MSCI IPSA.
- Elegir tipografía y color de acento definitivos entre alternativas visibles.
