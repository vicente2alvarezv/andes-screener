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

### D3 · Dólar y UF desde la API de la CMF, mindicador.cl como respaldo (UF: ver D26)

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

### D22 · Días "congelados" de Yahoo en Santiago se reparan con barras horarias

- Medido el 2026-12-03: desde jul 2026 (coincide con el paso a Nasdaq Eqlipse) la serie diaria
  `.SN` de Yahoo trae días con el cierre anterior repetido y volumen 0, aunque hubo transacciones.
  Ej.: ENTEL 21 de 21 días de agosto; SQM-B, 21 de 21 en agosto y septiembre; 1 y 2 dic en todas.
  Sin corregir, el 1D de hoy de Santander daba −4,82 % cuando el real era cercano a −0,2 %.
- Las barras de 1 hora cubren el 100 % de esos días en el último año. Un día diario con volumen 0
  se reemplaza por el último precio transado del día y su volumen intradía, y queda marcado
  `aproximada` (la interfaz muestra "≈"). El factor de ajuste por dividendos de la fecha se
  conserva. Sin barras horarias, el día queda como vino.
- Por qué "aproximada": en días normales el último precio horario coincide con el cierre diario
  (±0,05 %) entre el 78 % y el 98 % de las veces; la mayor diferencia medida fue 2,4 %,
  probablemente por la subasta de cierre, que la barra horaria no incluye.
- Al pasar los históricos a Supabase, se guarda el flag para poder reemplazar esos cierres si
  aparece una fuente oficial.

### D23 · Universo chileno inicial: 31 emisores del MSCI IPSA

- Nómina anunciada para el 1 sep 2026; los 31 símbolos `.SN` respondieron en Yahoo el 2026-12-03.
  Sectores propios en español en `src/config/universo-chile.ts` (Pampa Investments, holding de
  acciones de SQM, va en Materias Primas; Quiñenco, en Conglomerados).
- No se pudo confirmar si la revisión trimestral vigente desde el 1 dic 2026 cambió la nómina.

### D24 · Página Chile con datos reales

- **Indicadores con nombre exacto.** `CLP=X` se rotula "USD/CLP de mercado (no es el dólar
  observado)"; `HG=F`, "futuro COMEX". El MSCI IPSA (`MXIPSAPC.SN`) no tiene histórico diario en
  Yahoo: se arma con barras horarias desde su inicio (1 sep 2026), marcado "≈"; YTD y 1A quedan
  en "—" hasta que el índice cumpla la historia necesaria. La UF muestra "Sin fuente disponible".
- **Mapa de calor** con tokens propios (`--heat-pos/neg/neutral`) que mantienen el texto legible
  (≥4,5:1) en ambos temas; umbral de color por periodo en `config/heatmap.ts`. Sin capitalización
  no hay tamaño honesto: esas acciones se listan aparte. En celular, lista por sector.
- **Capitalización, P/U, dividendos y 52 semanas** vienen de Yahoo `quote` vía `yahoo-finance2`
  (maneja cookie y crumb), validados con Zod y con caché de 2 min.
- **Estado del mercado** = el que informa la fuente (`marketState`), no un horario propio, hasta
  confirmar el horario oficial (D7).
- **Refresco:** con el mercado abierto, `router.refresh()` cada 2 min si la pestaña está visible;
  el servidor responde desde su caché.

### D25 · Hora de actualización visible

- La barra de estado dice "Actualizado hoy, 16:42": la hora en que se consultó a la fuente el dato
  más antiguo de la página (con caché, hasta 2 min atrás), además de la última transacción. Cada
  indicador dice la hora de su último dato si es del mismo día; si no, la fecha.
- La página se refresca sola cada 2 min con la bolsa abierta y cada 5 min con la bolsa cerrada
  (dólar, cobre y noticias siguen cambiando), siempre que la pestaña esté visible.

### D26 · Más indicadores, solo los que cuadran

- Chile: MSCI IPSA, Chile en NY (ETF ECH), dólar, UF y cobre. Mundo: S&P 500, DXY, petróleo WTI,
  oro y bono del Tesoro a 10 años (su cambio va en puntos base, sin color).
- **UF desde el SII** (`sii.cl/valores_y_fechas/uf/ufAAAA.htm`): oficial, pública y sin clave. Se
  corta en la fecha de hoy porque la tabla trae días futuros ya fijados. Sus periodos se miden en
  días corridos. Reemplaza a mindicador.cl (sin respuesta) y a la API de la CMF (requiere clave),
  y habilita el lente UF de la API.
- **Descartados tras verificarlos el 2026-12-03:** `EURCLP=X` (+1,31 % el día en que el euro bajó
  0,33 % frente al dólar y el dólar subió 0,21 %: no cuadra) y `BZ=F` (Brent "Last Day Financial",
  poco volumen, −5,4 % cuando la prensa informaba −2 %). `CLF=X` existe pero con 4 decimales, sin
  precisión suficiente para la UF. El ETF `LIT` no se usa como "litio": son empresas, no el precio.

### D27 · Noticias por reglas, sin base de datos ni IA (Fase 4, primera versión)

- Feeds RSS verificados: Diario Financiero, La Tercera Pulso y Cooperativa Economía (Emol, BioBio
  y El Mostrador no tienen feed válido). Se piden a demanda con caché de 5 min, validados con Zod;
  un medio caído no bota a los demás y la página dice cuál no respondió.
- Solo titular, medio, hora y enlace: nunca el texto de la nota. La bajada se usa para etiquetar.
- "Lo que más afecta a las empresas" (top 5): noticias de las últimas 36 h que nombran a una
  empresa del universo, con puntaje transparente (empresas, temas, medios, σ del día, antigüedad)
  y la razón visible. Alias conservadores en `config/noticias.ts`. Notas con más de 3 empresas
  (rankings) no entran y cada empresa aparece una vez, para que el top no se repita.
- Pendiente para cuando exista Supabase: guardar las notas para tener historial y la ficha por
  empresa. La IA (Fase 6) podría resumir, pero requiere aprobar su costo.

### D28 · Filtro por sector y CSV

- `?sector=` filtra la tabla y deja ese sector solo en el mapa (ver D36). No se
  arrastra al cambiar de mercado. El CSV sale de `/api/cotizaciones?formato=csv` con el mismo
  sector y orden: separador `;`, coma decimal y BOM, para que Excel en Chile lo abra bien. Textos
  que parten con `=`, `+`, `-` o `@` se neutralizan.

### D29 · Velocidad: de 16 s a una respuesta inmediata

- Medido el 2026-12-03 en producción: entre 12 y 16 s por visita, también en visitas seguidas.
- **Causa 1, código propio:** `fechaEnZona` creaba un `Intl.DateTimeFormat` por cada barra (unas
  92.000 por carga): 4,2 s en un PC contra 0,08 s reutilizando uno por zona. Una prueba lo vigila.
- **Causa 2, caché:** `"use cache"` guarda en la memoria de cada instancia y en Vercel no persiste
  entre visitas. El resultado ya calculado (~33 KB por periodo) va ahora en `"use cache: remote"`
  (Runtime Cache). Vencido el plazo, la visita recibe el último resultado y la actualización corre
  detrás; la página dice "actualizando…" y pide los datos nuevos a los 5 s.
- **Costo cero:** el plan Hobby incluye 1 M de lecturas y 200 mil escrituras al mes (bloques de
  8 KB), compartidas con los otros proyectos de la cuenta; al pasarse se pausa, no cobra. Por eso se
  guarda el resultado y no las series. Cada deploy parte con la caché vacía.
- **Google Finance descartado:** no tiene API pública y habría que leer su web. Yahoo no era el
  problema: 62 peticiones toman 1,4 s de a 12 acciones (antes, de a 4, 3,1 s).

### D30 · Estados Unidos con el mismo código que Chile

- `/internacional` (en el menú, "EE.UU.") usa los mismos datos, cálculos y componentes. Lo que cambia
  por mercado está en `config/definiciones.ts`.
- Universo: las 100 mayores empresas del S&P 500 el 2026-12-03, una por emisor. Integrantes y sector
  GICS desde Wikipedia; capitalización y bolsa desde Yahoo. Es una foto: hay que regenerarla.
- Noticias de CNBC y MarketWatch, en inglés. Se buscan empresas solo en el titular, y un banco
  citado como analista no cuenta como noticia del banco.

### D31 · Mapa de calor en celular y ficha de la acción

- El mapa se dibuja dos veces (ancho y vertical) y en celular va primero. El texto se ajusta a cada
  celda; los sectores de menos de 1 % se juntan en "Otros".
- Cada acción es un enlace a Yahoo Finance con `data-accion`: con JavaScript abre la ficha (precio,
  90 días y métricas) y sin él, o con Ctrl/Cmd, va directo a Yahoo.
- Google Finance se enlaza solo en EE.UU.: Entel y SQM respondieron "Page Not Found".

### D32 · Dólar: historial oficial, precio de mercado

- El gráfico de 90 días usa el **dólar observado** que publica el SII. La serie diaria `CLP=X` de Yahoo
  tiene cierres que no calzan (1.007 el 30 nov 2026; el observado de esa rueda fue 1.035).
- El SII publica con uno o dos días de desfase: el último punto es el precio de mercado y se rotula.
- El texto describe (máximo, mínimo, promedio, movimiento típico, cobre y DXY); no proyecta.

### D33 · Variación de 1 día contra el cierre anterior de la cotización

- La serie diaria de Yahoo trae cierres malos en monedas y futuros: el 3 dic 2026 el cobre salía
  +1,68 % (real +0,22 %) y el dólar +0,22 % (real +0,86 %). En 1D, los indicadores usan el cierre
  anterior de la cotización; en los demás periodos, las monedas usan el último precio horario del día.
- Pendiente: los futuros en 1S o más siguen con la serie diaria, que puede diferir 1 a 2 %.

### D34 · Futuros y menú principal

- `/futuros` es una sección del menú, no un mercado: índices y materias primas, más las acciones de
  EE.UU. que se transan antes de abrir o después de cerrar. El texto explica qué es un futuro y que no
  asegura cómo abrirá la bolsa.
- El menú usa el color de marca en la opción activa, con banderas y nombres completos. En celular ocupa
  su propia fila a todo el ancho y queda fijo al bajar.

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

### D36 · Relieve: mapa de calor 3D sobre un plato que gira **(aprobada, 2026-12-04)**

- El mapa es lo primero de cada página. Color y altura dicen lo mismo (cuánto cambió el precio), así
  que nadie depende solo del color. El área usa `capitalización^0,6` para que las chicas se puedan tocar.
- Pensado para el dedo: deslizar de lado gira, tocar un sector lo aísla y tocar una empresa abre su
  ficha. Deslizar hacia arriba o abajo mueve la página; la rueda del mouse gira hasta 225° y la suelta.
- `three` (unos 150 KB comprimidos) se descarga después de mostrar la página y un solo motor viaja entre
  mercados. Sin WebGL aparece el mapa plano de D24. `?vista=plano` lo deja plano para quien lo prefiera.
- El servidor entrega los seis periodos juntos: cambiar de periodo no espera a la red.
- El cambio de un sector es el promedio de sus empresas según capitalización. Todo lo que el plato
  ofrece también está como enlaces, para teclado y lectores de pantalla.
- Luz de estudio: reflejos de una sala con lámparas, sombras de contacto y color que rebota entre
  bloques. Quieto, el plato promedia 48 tomas para quedar nítido; al girar dibuja una sola y, si el
  equipo es lento, baja la resolución. El metal sigue al tema; verde y rojo no cambian.
- Zoom con dos dedos solo hacia adentro (hasta 4 veces). Girar lo suelta a medida que el plato avanza,
  para no tener que elegir entre acercarse y girar. El zoom del navegador sigue libre fuera del plato.

### D37 · Tecnológicas en Futuros con el precio de la propia acción (2026-12-04)

- CME lista futuros de acciones (`SNVDA=F`…) y Yahoo los entrega, pero casi no se transan: el último
  precio de varios tenía 1 a 7 días y el cierre con que se comparan era posterior, lo que daba cambios
  falsos. Anthropic y AMD no tienen. Los ETF de una sola acción encontrados van a 2x.
- Se usa la acción, con sus precios de antes de la apertura y después del cierre. De noche queda el
  último precio con su hora.
- SpaceX (SPCX) y Anthropic (ANT) entran al universo de EE.UU. aunque no estén en el S&P 500.

### D38 · Mis inversiones: riesgo con CAPM, sin proyectar rentabilidades (2026-12-04)

- La lista vive en `localStorage`. El navegador recibe los retornos de todas las acciones y calcula ahí:
  el servidor nunca sabe qué eligió cada persona.
- Modelo de mercado con retornos semanales (los diarios ensucian la comparación entre bolsas con horarios
  distintos). El índice chileno se arma con las acciones del universo, porque Yahoo no tiene su historia.
- Optimizador de mínima varianza con covarianzas de Ledoit-Wolf y tope por acción. Se descartó maximizar
  retorno/riesgo: en una prueba con datos desde 2010 prometía mucho más de lo que después rendía.
- No se muestra el retorno esperado del CAPM ni qué comprar: la CMF lo considera asesoría de inversión.

### D39 · Portafolios, botón Optimizar y línea del mercado (2026-12-04)

- Varios portafolios con nombre, en `localStorage` (la lista única de D38 pasa a ser el primero).
- Tres objetivos, todos de riesgo: riesgo propio (residuos del modelo de mercado), varianza y riesgo
  parejo. No hay "máximo retorno": elegir mirando ganancias pasadas no se sostiene después.
- El CAPM se muestra hacia atrás (línea del mercado y alfa de Jensen), nunca como retorno esperado.
- Cada resultado trae una prueba con el último año, que el optimizador no ve.
- El índice chileno pesa cada empresa con el tamaño que tenía cada semana: con el de hoy, el retorno de la
  bolsa salía inflado. Sigue usando las empresas actuales del índice.
- La TPM está en `src/config/tasas.ts`: no hay una fuente gratuita y estable que la entregue sin registro.

### D41 · Mis inversiones se muda a Cumbre (2026-12-06)

- El optimizador necesitaba explicar qué hace antes de pedir acciones, y en una pestaña del screener
  quedaba corto. Pasa a un sitio propio, Cumbre (`andes-portafolio.vercel.app`, repositorio aparte).
- Andes sigue siendo la fuente de datos: Cumbre pide `/api/cotizaciones` y `/api/retornos` desde su
  servidor, así que esas rutas son un contrato público y no deben cambiar de forma sin avisar.
- El menú y la tecla M llevan a Cumbre; `/mis-inversiones` redirige ahí. El botón de la ficha abre Cumbre
  con `?agregar=mercado:TICKER` y la acción queda en el portafolio activo de ese sitio.
- Los portafolios guardados en este dominio no se traspasan todavía (pendiente en Cumbre).

### D42 · Velas diarias para Cumbre (2026-12-07)

- `/api/velas?mercado=&accion=&dias=` entrega apertura, máximo, mínimo, cierre y volumen de hasta dos
  años, ajustados por dividendos con el mismo factor que el cierre. Es contrato público, como D41.
- `/api/velas?serie=usdclp` entrega el dólar diario, para que Cumbre pase a pesos las acciones de EE.UU.
- Una barra de Yahoo incoherente (máximo bajo la apertura o el cierre) o un día armado con barras
  intradía (D22) va sin apertura, máximo ni mínimo: se dibuja solo el cierre en vez de inventarlos.

### D43 · Velas chilenas sin la apertura de Yahoo (2026-12-07)

- En `.SN`, Yahoo entrega la apertura diaria igual al mínimo del día casi siempre (SQM-B: 53 de 60
  sesiones; Banco de Chile y Falabella, ~50 de 60). La primera barra de 5 minutos muestra otra apertura
  (SQM-B el 2026-11-09: 55.706, no 54.325). Con ese dato las velas de Cumbre salían verdes aunque la
  acción bajara. El máximo y el mínimo sí calzan con las barras intradía.
- En `/api/velas?mercado=chile`, una vela con la apertura igual al máximo o al mínimo va sin apertura,
  máximo ni mínimo (solo cierre), igual que las incoherentes de D42. La forma de la respuesta no cambia.
  Se pierden también algunos días reales que abrieron en su extremo: mejor eso que una vela falsa.
- EE.UU. no cambia. Pendiente posible: reconstruir la apertura con la primera barra de 5 minutos
  (Yahoo solo guarda ~60 sesiones).

### D44 · Fondos mutuos desde la cartera mensual de la CMF (2026-12-07)

- Fuente: la cartera de inversiones de los fondos mutuos que publica la CMF (Circular 1333), gratis y
  sin clave: `POST ffm_download.php` con `mm`, `aa` y `cartera=NACI|EXTR`. Viene separada por `;` y en
  UTF-8 (no Latin-1). Si el mes no está publicado responde "Sin información"; se prueba el mes anterior
  y hasta tres meses atrás. Noviembre 2026 ya estaba el 7 de diciembre: 403 fondos.
- El listado de fondos vigentes de la CMF (`consulta.php?entidad=RGFMU`) agrega nombre completo y
  administradora. Si falla, la cartera se entrega igual, sin esos dos campos.
- Se agrupa por RUN: hay nombres repetidos entre administradoras. Una misma acción puede venir en varias
  filas de un fondo (VAPORES aparece 4 veces en BICE Chile Selectivo): se suman.
- Grupos: acciones (ACC, ACE, ADR), bonos (bonos, letras y pagarés), depósitos (DPC, DPL, DPSA), fondos
  (cuotas de fondos y ETF) y otros (todo código que no esté en la lista). Los porcentajes informados
  pueden sumar menos de 100 %: el resto es caja u otros activos que la cartera no detalla, y no se rellena.
- Contrato público para Cumbre, como D41:
  - `GET /api/fondos` → `{ periodo: "AAAA-MM", fuente: { nombre, url }, fondos: [{ run, nombre,
nombreLargo?, administradora?, totalPorTipo: { acciones, bonos, depositos, fondos, otros },
acciones, extranjero }] }`. `acciones` es el % en acciones **chilenas** (las que se pueden pintar en
    el mapa); `totalPorTipo.acciones` incluye también las extranjeras. `extranjero` es el % del archivo EXTR.
  - `GET /api/fondos?run=9019` → lo mismo del fondo, más `periodo`, `fuente`, `porPais` e
    `inversiones: [{ nemotecnico, nombre?, tipo, grupo, pais, porcentaje, clave }]`, de mayor a menor.
    `clave` es `chile:TICKER` o `internacional:TICKER` si Andes ya cotiza esa acción (las extranjeras
    solo si vienen como "TICKER US …"); si no, `null`. 404 si el RUN no está en la cartera del mes.
  - 502 con un mensaje si la CMF no responde. Caché de un día (la fuente cambia una vez al mes).
- El país es el del emisor: un ETF irlandés que invierte en Asia cuenta como Irlanda (IE).
- El archivo de un mes crece en sus primeros días, a medida que los fondos informan: el de noviembre
  pasó de 403 a 412 fondos durante el 7 de diciembre. Por eso la caché dura un día y no un mes.

### D45 · Sección Fondos mutuos: galería, ficha y "Contra el IPSA" **(aprobada, 2026-12-07)**

- Se mostraron tres propuestas con datos reales (ficha, galería y contra el IPSA). La persona eligió
  la galería como entrada y, al abrir un fondo, la ficha y debajo la comparación con el IPSA. Pidió
  que se pueda buscar.
- `/fondos`: buscador (nombre, administradora o RUN, sin tildes), grupos armados por Andes con la
  cartera (acciones chilenas ≥ 60 %, inversión extranjera ≥ 50 %, bonos y depósitos ≥ 60 %, el resto
  mixtos) y tarjetas con un mapa en miniatura si el fondo tiene ≥ 20 % en acciones chilenas. La
  búsqueda y el grupo quedan en la URL (`?q=`, `?tipo=`).
- `/fondos/RUN`: mapa de calor de sus acciones chilenas (tamaño = % del fondo, color = variación de
  hoy, mismos colores y umbral que el mapa del mercado en 1D), mezcla por tipo, país del emisor, sus
  10 inversiones más grandes y "Contra el IPSA": mapa pintado por diferencia de peso en puntos
  porcentuales (azul más, ocre menos; nunca verde o rojo, que significan sube o baja), coincidencia
  con el ETF It Now MSCI IPSA (suma de mínimos de los pesos, ambos sobre sus acciones chilenas) y las
  ocho mayores diferencias. Tocar una acción abre su ficha, como en el mercado.
- "Sus acciones chilenas hoy" promedia la variación de sus acciones según la cartera informada. Se
  dice en pantalla que no es la rentabilidad del fondo. Toda página dice de qué fecha es la cartera y
  que no es una recomendación.
- Menú: quinta opción "Fondos" (tecla O). Bajo 360 px "Mis inversiones" se acorta a "Invertir" para
  que quepan las cinco. El menú lee la ruta dentro de un límite de Suspense: `/fondos/[run]` es la
  primera ruta con un segmento variable y la ruta solo se conoce al visitar.
- `colorCelda` mezcla ahora en oklab: en oklch, entre el rojo (tono 25) y el gris azulado (tono 255),
  el camino corto del círculo de tonos pasaba por el morado. Solo afecta al mapa plano de respaldo; el
  Relieve 3D tiene su propio pintor.

### D46 · Sección AFP con datos de la Superintendencia de Pensiones (2026-12-07, falta el visto bueno)

- Pedido: las 7 AFP, sus fondos A a E, cómo se reparten y una explicación corta de los fondos.
- Fuente única, pública y gratuita: la Superintendencia de Pensiones (SP). Sin User-Agent de
  navegador responde 404. Tres estadísticas, cada una en su propia caché (una caída no borra lo
  último bueno):
  - Valor cuota y patrimonio diario por fondo (`vcfAFPxls.php`, CSV con `;`, cifras chilenas; exige
    `fecconf` = fecha de consulta). Los últimos días pueden venir solo para algunas AFP: el mapa usa
    la última fecha común a las 7. Caché de 6 horas.
  - Rentabilidad real mensual (`getRentabilidad.php?tiprent=FP`): la calcula la SP descontando la UF;
    Andes no la recalcula. Mes, año, 12 meses y promedio desde 2002 (Modelo y Uno no lo tienen).
  - Cartera agregada por AFP (Cuadro Nº 2, en millones de dólares y % del fondo). Los enlaces van
    cifrados (`param=`), así que se leen del índice mensual `loadCarAgr.php`. El 2026-12-07 por la
    tarde ese índice empezó a responder "página no encontrada" también en el navegador, aunque el
    centro de estadísticas de la SP sigue enlazándolo; los cuadros mismos sí responden. Mientras no
    vuelva, la cartera aparece como "no disponible".
- Comisiones: no hay una fuente oficial que se pueda leer de forma automática (la tabla vive en una
  aplicación de la SP que carga desde un servicio interno). No se muestran cifras; se enlaza la
  tabla oficial.
- `GET /api/afp` → `{ fuente, fechaComun, rentabilidad: { periodo, rotulos, sistema } | null,
cartera: { fecha, total } | null, afps: [{ id, nombre, patrimonio, fondos: [{ tipo, cuota,
patrimonioComun, rentabilidad, cartera }] }] }`. `?afp=habitat` devuelve `afp` con la serie
  semanal del valor cuota del último año. 404 si la AFP no existe, 502 si no llega nada de la SP.
  Porcentajes en % (7,31 = 7,31 %), montos en pesos y la cartera en millones de dólares.
- `/afp`: explicación de A a E con el % real en acciones de cada fondo y el cambio a fondos
  generacionales en abril de 2027 (enlace a la SP); mapa de las 7 AFP (tamaño = patrimonio del fondo
  elegido, color = rentabilidad real del periodo, ±3 % en un mes y ±10 % en el año o 12 meses) con
  fondo y periodo en la URL; tarjetas por AFP. `/afp/[afp]`: sus cinco fondos con valor cuota,
  patrimonio, rentabilidad junto al promedio del sistema y en qué invierte.
- Sin ranking: las AFP van en orden alfabético y toda página dice que la rentabilidad pasada no
  asegura la futura y que no es una recomendación.
- Menú: sexta opción "AFP" (tecla A).

### D47 · Fondos: cada uno con su última cartera, y el mapa por periodos (2026-12-07)

- Problema real: alguien buscó "Security Gold" y no apareció. Andes mostraba solo el último mes de
  la CMF, y cada administradora informa en días distintos: el 7 dic BICE (que hoy administra los
  fondos Security) aún no informaba noviembre, y 10 de sus fondos desaparecían.
- Ahora se juntan los 3 últimos meses publicados y cada fondo usa el más reciente en que aparece
  (`ultimaCarteraPorFondo`). De meses anteriores solo entran fondos que el listado de la CMF da
  como vigentes. La tarjeta dice "Cartera de octubre de 2026" y el aviso cuenta cuántos fondos
  aún no informan. Resultado: 447 fondos vigentes, igual que el listado.
- Los fondos vigentes sin cartera en esos 3 meses (13, casi todos nuevos) aparecen al buscar, con
  "Aún no informa su cartera a la CMF", sin ficha.
- `/api/fondos` agrega `periodo` a cada fondo (aditivo: el contrato D44 no cambia).
- Mapa de cada fondo: selector Hoy, 1 semana, 1 mes, 3 meses, 6 meses y 1 año (`?periodo=`), con
  una frase que explica qué mide cada uno. Los cambios salen del plato que ya calcula el mercado;
  6 meses (126 sesiones) se agregó como campo aparte de la pieza para no tocar el selector global
  ni el Relieve aprobado. Escala de color: la del mercado, y ±18 % para 6 meses.
- Ranking de los fondos que más rentaron: ver D48.

### D48 · Ranking de fondos con la rentabilidad del comparador de la AAFM (2026-12-07, decidido por la persona)

- La CMF publica el valor cuota diario de cada fondo, pero su consulta pide reCAPTCHA: no se
  automatiza ni se salta. La única fuente gratis y completa es el comparador público de la AAFM
  (fondosmutuos.aafm.cl), que lee una API sin clave (`api.dashboardffmm.abaqus.cl`) con datos de
  RiskAmerica. No está documentada ni tiene permiso de uso explícito. Se le explicó a la persona y
  respondió "Sí, úsala igual".
- Cómo se usa con cuidado: se pide una vez al día (`"use cache: remote"`, revalidación 24 h), 10
  pedidos a la vez, con un navegador común como User-Agent; se cita "AAFM, con datos de
  RiskAmerica" con enlace al comparador. Si más del 10 % de los pedidos falla, o la API cambia de
  forma (Zod), el ranking no se muestra y la galería sigue igual: nunca un orden sesgado.
- Rentabilidad = la que publica el comparador para el valor cuota (neta de comisiones), en la moneda
  del fondo. Periodos: mes en curso, 3 meses, 6 meses y 1 año.
- Serie que representa al fondo: vigente, no APV ni institucional, con monto mínimo de hasta $5
  millones o US$ 5.000; se prefiere la "A" y si no, la más antigua. Las series APV o
  institucionales cobran menos y rentan más: mezclarlas haría ganar a fondos que una persona común
  no puede comprar.
- Solo entran fondos con cartera en Andes (cada fila abre su ficha). Se ordena, no se recomienda:
  el pie lo dice, junto con que la rentabilidad pasada no asegura la futura.
- Si la AAFM deja de responder o pide registrarse, se quita el ranking (un archivo:
  `providers/aafm.ts`) y se evalúa otra fuente.

### D49 · Rentabilidad real de cada fondo, deuda legible y ranking arriba (2026-12-07)

- Pedido: en los fondos de bonos "no aparece nada" (mapa vacío, sin rentabilidad), y el ranking,
  llamativo y antes del buscador.
- Fuente: el reporte diario de la misma API de la AAFM (D48). Trae, por cada serie, el valor cuota,
  el factor de reparto de dividendos y la rentabilidad del mes, 3 y 6 meses, del año y de 1, 3 y 5
  años. El ranking pasa de ~430 pedidos (uno por fondo) a 29 (un reporte paginado): la primera
  carga baja de ~73 s a ~10 s.
- Gráfico de cada fondo: la historia de su serie de referencia (filtro `share_class_id`, ~4
  pedidos por año, en caché un día). La curva es valor cuota sobre el del día base, por los
  factores de reparto. **No** se usa la rentabilidad diaria del reporte: en fondos que reparten
  dividendos los cuenta dos veces (ETF del IPSA: +8,6 % en un año contra +4,8 % oficial).
  Verificado: la cuenta reproduce las cifras oficiales al cuarto decimal (Gold y el ETF; prueba
  con extractos reales).
- La ficha muestra "Cuánto ha rentado" arriba en los fondos sin acciones chilenas y bajo el mapa
  en los de acciones; las tarjetas sin mapa muestran su rentabilidad a 1 año (o 6 o 3 meses si son
  nuevos). La cifra grande es la oficial; el gráfico, la cuenta de arriba.
- "Cómo es su deuda": de la misma cartera de la CMF (columnas de vencimiento, unidad y
  clasificación que antes no se leían). Quién emite (por tipo de instrumento), plazo, moneda,
  clasificación y vencimiento promedio. Los 10 mayores se describen ("Depósito a plazo BCI · vence
  mar 2027 · en pesos"); los nombres de emisores son una lista corta verificada por RUT y
  nemotécnico. No se muestra la TIR: se leería como una promesa de rentabilidad.
- Corrección de paso: `DPSA` no son depósitos, son opciones de suscripción de acciones (pasan a
  "otros").
- ¿Se puede calcular la rentabilidad de un fondo con sus pesos y los precios? No de forma
  confiable: la cartera es mensual (los cambios dentro del mes no se ven), los bonos chilenos no
  tienen precios diarios gratuitos y faltan comisiones, caja y aportes/rescates. El promedio
  ponderado de las acciones chilenas ya se muestra, rotulado como tal; la rentabilidad real viene
  del valor cuota.

### D50 · `/api/fondos/series` para combinar fondos en Cumbre (2026-12-07, contrato público)

- Pedido: que en Cumbre se puedan combinar fondos mutuos como las acciones. Cumbre no puede pedir
  fondo por fondo (su regla: el servidor no sabe qué tiene cada persona), así que va todo en una
  respuesta, como `/api/retornos`.
- Forma:
  `{ fuente: {nombre, url}, hasta, viernes: string[54], dias: string[], fondos: [{ run, nombre,
nombreLargo?, administradora, categoria, serie, moneda, retornos: (number|null)[53],
valores: (number|null)[], cartera: {clave, porcentaje}[] }] }`.
  - `hasta` es el mismo viernes de `/api/retornos`; `retornos[k]` va de `viernes[k]` a
    `viernes[k+1]` y calza con las últimas 53 semanas de `/api/retornos`. Decimal, 5 decimales,
    neto de costos; valor cuota sobre el de la semana anterior por cada factor de reparto una vez
    (D49). `null` si falta el valor de una de las dos semanas (como en `/api/retornos`, el valor
    vale si es de los 4 días anteriores al viernes).
  - `dias`: días hábiles de los últimos 372 días; `valores`: valor cuota de la serie en su moneda,
    6 cifras significativas (con 4 la cuota de un fondo de deuda no se movería de un día a otro),
    `null` si falta, nunca se rellena.
  - `categoria`: tipo de fondo de la AAFM. `serie`: la misma del ranking (D48). `cartera`: solo
    acciones que Andes cotiza (`chile:X`, `internacional:X`), % del activo, de la cartera CMF.
  - Fondos sin serie común en la AAFM no van. 502 `{error}` si la AAFM falla o salen menos de 300
    fondos.
- Opción A de la persona (1 año, no 3): 3 años habrían sido ~5.100 pedidos a una API sin permiso
  explícito. La historia se pide por trimestres de calendario (una página de 100 filas cada uno) y
  los cerrados quedan en caché un mes: la primera carga son ~5 pedidos por fondo (~2.100, ~90 s),
  y después ~1 por fondo al día. Si algún día se quiere B (3 años), cambia `SEMANAS_FONDOS` y solo
  crece el largo de `retornos`.
- Medido el 2026-12-07: 425 fondos, 400 con las 53 semanas, 1,2 MB, 89 s en frío y 60 ms en caché.

### D51 · Qué es cada inversión de un fondo, buscador visible e invitación a Mis inversiones (2026-12-07, pedido de la persona)

- Cada una de las 10 inversiones más grandes trae una línea en palabras simples y, al tocarla, un
  panel con qué es, sus datos de la cartera CMF y su rentabilidad si hay fuente gratuita:
  - Cuotas de otro fondo mutuo chileno (CFM, por el RUN del emisor): rentabilidad de la AAFM (D48)
    y enlace a su ficha.
  - ETF y acciones extranjeras con código de bolsa estilo Bloomberg ("EWT US", "CEMA LN"):
    se traduce a Yahoo (`simboloBolsa`) y se muestra 3 meses y 1 año con cierre ajustado.
    Bolsas que no conocemos (LX, ISIN) no se adivinan.
  - Bonos, depósitos y pagarés: qué son, emisor, vencimiento, moneda y clasificación. **Sin
    rentabilidad propia:** no hay precio diario público y gratuito, y se dice así.
  - Acciones chilenas que Andes cotiza: abren la ficha de acción que ya existe.
  - Qué sigue un ETF sale solo de su nombre ("Msci Taiwan" → acciones de Taiwán); si el nombre no
    lo dice, no se describe el objetivo.
- El buscador de fondos va en un recuadro destacado ("Busca tu fondo") y hay un botón "Buscar mi
  fondo" junto al título: un amigo de la persona no lo había visto.
- Fondos, Chile, EE.UU. y Futuros muestran una invitación a Mis inversiones (Cumbre). El texto
  describe lo que hace la herramienta (combinar, ver cuánto se mueve la mezcla y de dónde viene su
  riesgo) y dice que describe el pasado y no es una recomendación; no promete "invertir mejor"
  (CMF). La ficha de cada fondo tiene "Agregar a mi portafolio en Cumbre" con
  `?agregar=fondo:RUN`, que depende de que Cumbre acepte fondos. Como Cumbre hoy ignora en
  silencio las claves que no conoce, el botón queda apagado (`CUMBRE_ACEPTA_FONDOS = false`)
  hasta que Cumbre avise que lo publicó; las invitaciones que solo llevan a /portafolio sí van.
  Cumbre lo publicó el 2026-12-08 (a1a396e) y el botón se prendió. Cumbre enlaza de vuelta a
  `/fondos/RUN` desde cada fondo: esa ruta es parte del contrato y no debe cambiar.

### D52 · /afp parte por "¿En qué AFP estás?" (2026-12-07, la persona eligió la C)

- La persona sentía /afp "enredado": para ver una sola AFP había que pasar la explicación de los
  fondos y el mapa de las 7. Se mostraron 3 alternativas (A: botones de AFP arriba; B: tarjetas
  primero; C: elegir AFP y fondo) y eligió la C.
- Arriba de todo: eliges tu AFP y tu fondo (parte en C) y ves su rentabilidad real en 12 meses,
  su puesto entre las 7 en ese fondo, la lista ordenada y "Ver todo de <AFP>". El resto de la
  página (explicación, mapa y tarjetas, ya aprobados) no cambia.
- Lista y no barras: en 12 meses las 7 AFP rentaron negativo en el fondo C, y con barras por valor
  absoluto la más larga habría sido la peor. Solo cifras de la Superintendencia; si falta, "—".

### D53 · Cumbre, mucho más visible en Andes (2026-12-08)

- Pedido de la persona: "en el screener publicita mucho más el negocio de Cumbre" y mejorar un poco
  la estética. Se aplicó directo (regla de trabajo del 2026-12-07).
- Una sola pieza, `components/inversiones/Cumbre.tsx`, con los colores de Cumbre. Partió en ámbar;
  el mismo día Cumbre cambió de identidad (su 8a0f88b, P14: negro #05060a y azul hielo #7ea2ff) y
  Andes la siguió. La clase `tema-cumbre` cambia el fondo y los grises a los de Cumbre en los dos
  temas de Andes, así su azul hielo no se confunde con el azul de Andes. La letra sigue siendo la
  de Andes (Inter): no se carga Geist solo para estos bloques.
- El menú dice "Cumbre" (antes "Mis inversiones"/"Invertir") con su marca; el id sigue siendo
  `inversiones` para no romper el atajo M ni `/mis-inversiones`.
- Bloque grande entre Rankings y Noticias en Chile y EE.UU., y en Futuros, Fondos y AFP: qué hace
  en tres puntos, "Abrir Cumbre" y un dibujo de la curva del riesgo al sumar empresas, sin cifras
  (los números reales viven en Cumbre).
- Tarjeta "Llévalo a Cumbre" en cada ficha de acción (`chile:TICKER`, `internacional:TICKER`), en
  cada fondo (`fondo:RUN`) y en la página de cada AFP (abre Cumbre, sin agregar nada).
- Textos dentro del límite de la CMF: describen lo que hace la herramienta ("baja el riesgo propio
  de cada empresa", "mira qué habría pasado"), nunca qué comprar ni que se ganará más.

### D54 · Si la AAFM publica un día a medias, se usa el último completo (2026-12-08)

- El 8 dic 2026 la AAFM decía que su último día era el 7, pero ese día traía 7 fondos de ~430.
  Andes lo rechazaba (mínimo 300) y la rentabilidad de los fondos, su ranking y las series para
  Cumbre quedaban en "no respondió" apenas vencía la caché.
- Ahora `ultimoDiaCompleto` retrocede día a día (hasta 7) y usa el primero con al menos 300 fondos;
  la fecha que se muestra es la de ese día, no la que anunció la AAFM. Si ninguno está completo,
  sigue el aviso honesto: no se rellena nada.

### D55 · `/api/cotizaciones?fresco=1`: precios más frescos para el panel en vivo de Cumbre (2026-12-08)

- La persona notó que los precios de Cumbre "no cambian cada segundo": Cumbre pregunta cada segundo,
  pero Andes renueva el resultado cada 120 s (Chile) o 180 s (EE.UU.).
- Rehacer todo el mercado más seguido serían ~100 pedidos a Yahoo cada vez. En cambio, `fresco=1`
  toma el resultado normal y le pone encima los últimos precios de una sola petición (la cotización
  de todas las acciones juntas), con su propia caché: 15 s en EE.UU. y 30 s en Chile (Yahoo entrega
  Chile con 15 a 20 min de retraso y no cambia más de una vez por minuto). Son 4 y 2 pedidos por
  minuto como máximo, y solo mientras alguien mira.
- La variación se recalcula sobre la misma base del periodo; un precio solo reemplaza al guardado si
  es posterior. El mapa en relieve y los indicadores siguen con su ritmo normal. Solo en la moneda
  nativa.
- Con la bolsa cerrada no se pregunta nada: entrega el resultado normal. Si Yahoo falla (un 429, por
  ejemplo), el error no se guarda: queda el último resultado bueno o, si no hay, el normal. Nunca
  responde con error por esto. Las páginas de Andes no lo usan.

### D56 · Precios en vivo en la tabla, y EE.UU. sin aviso de retraso (2026-12-08)

- La persona pidió que el screener refresque cada segundo, como Cumbre, y quitar el aviso de "20
  minutos de retraso", al menos en Cumbre.
- Retraso: con la bolsa abierta, los precios de EE.UU. de Yahoo tenían segundos de antigüedad aunque
  Yahoo declara 15 o 20 min (`exchangeDataDelayedBy`). El aviso era falso: ahora EE.UU. dice "Precios
  en tiempo real" y la API entrega `retrasoMinutos: 0`. La Bolsa de Santiago sí llega con unos 20 min,
  así que ese aviso se mantiene: quitarlo haría pasar precios viejos por actuales.
- Cada segundo: rehacer la página entera cada segundo gastaría el cupo gratis de Vercel en horas. En
  cambio, `PreciosEnVivo` pide a `/api/precios` (solo precio y hora, liviano) cada segundo, mientras
  la pestaña está visible y la bolsa abierta. La CDN guarda esa respuesta 1 s y el servidor pregunta
  a Yahoo una vez cada 5 s (EE.UU.) o 15 s (Chile), mire quien mire: el precio cambia al ritmo de la
  fuente, no más rápido. Con la bolsa cerrada revisa cada minuto si abrió.
- Ajuste del mismo día, a pedido de la persona: la página ya no pregunta cada segundo, sino al ritmo
  en que el servidor renueva (5 s EE.UU., 15 s Chile). Preguntar más seguido traía 4 de cada 5
  veces el mismo precio y gastaba el cupo de pedidos de Vercel: un pedido por pestaña abierta, que
  trae todas las acciones juntas.
- Se mueven el precio y la variación de la tabla y de la ficha, con el brillo verde o rojo de §8.5.

### D57 · ETF de EE.UU. en Andes y en las API de Cumbre (2026-12-10)

- La persona invierte en ETF (por ejemplo NVDL, Nvidia 2x) y no aparecían. Se agregan 67 ETF
  populares en `config/etfs-usa.ts`: índices, sectores, dividendos, bonos, materias primas, cripto,
  países, apalancados e inversos. Todos verificados en Yahoo el 2026-12-10.
- Van al final del universo de EE.UU., así que salen en todas las API que lee Cumbre
  (`/api/cotizaciones`, `/api/retornos`, `/api/velas`, `/api/precios`, `fresco=1`) con los campos
  nuevos `tipo: "accion" | "etf"` y `descripcion` (qué sigue, en una frase). Su `sector` es la
  categoría ("ETF apalancado", "ETF bonos"…) y `capitalizacion` es `null`.
- En el screener van aparte, en "ETFs populares", agrupados por tipo: el mapa en relieve, los
  rankings y la tabla siguen siendo de acciones (un ETF no tiene tamaño de empresa). La ficha de un
  ETF dice qué sigue y no muestra capitalización ni P/U.
- Apalancados e inversos: frase neutra ("Busca el doble del movimiento diario de Nvidia; en varios
  días puede alejarse del doble"), sin consejos (CMF).
- Reparto pendiente: el día que un ETF paga un reparto grande, Yahoo ajusta el cierre anterior de la
  cotización antes que la historia (AAPU marcaba −19,6 % un día que bajó 6,1 %). Si difieren más de
  3 %, se ajustan los cierres anteriores por ese factor (`ajustarRepartoPendiente`, solo ETF).
  Verificado: los 67 quedan a menos de medio punto de la variación del día que informa Yahoo.
- Costo: EE.UU. pasa de 102 a 169 series por renovación (cada 3 min) y la cotización en lote lleva
  169 símbolos. Sigue siendo una sola petición en lote para los precios en vivo.

  El mapa en relieve, los rankings y los indicadores siguen renovándose cada 2 o 3 minutos.

## Convenciones de código

- Nombres del dominio en español, como en la especificación (`calcularVariacion`,
  `SelectorPeriodo`); términos técnicos genéricos en inglés. Commits en inglés (Conventional Commits).
