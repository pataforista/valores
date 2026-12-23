# Revisión diagnóstica y plan de mejora — Valores del Valle

*Fecha: 2026-11-25 · Alcance: toda la app (HTML, CSS, JS, SW, manifest, tests) + verificación visual manual (11 capturas desktop/móvil 375px/dark)*
*Tercera revisión: actualiza y sustituye el diagnóstico del 2026-07-18.*
*Verificación del 2026-11-26: puertas de calidad en verde y los 14 hallazgos reconfirmados contra el código en `7689e86` y con 11 capturas nuevas; ver §F.*
*Actualización del 2026-12-23 (`79085f0`, PR #27): **los hallazgos B1–B14 y C1–C3 ya están resueltos en su mayoría**; ver §G para el estado real y lo que aún queda pendiente.*

## Resumen ejecutivo

**Veredicto: la app está cerca del uso clínico, pero aún no lo cumple sin reservas.** Las puertas de calidad están en verde por primera vez (ESLint limpio, Playwright 9/9, `check-sw-assets` OK, SW v19 con todos los módulos precacheados) y la mayor parte del plan de julio está resuelta: export terapéutico completo, sugeridor normalizado, toasts sin pisarse, Diana con historial y gráfica, recordatorios `.ics`, validación profunda del respaldo, modales propios en lugar de `prompt()`, iconografía SVG, cabecera colapsada en menú "⋯" y fondo "valle" temático.

Lo que **impide declarar lista la versión clínica** hoy:

1. **Dos bugs funcionales altos**: la tecla Escape roba el foco al menú de cabecera desde cualquier contexto (rompe el teclado en modales/SOS), y el reordenamiento táctil del Top 10 acumula listeners en cada render (fantasmas duplicados y reorders aplicados N veces: el orden se baraja solo con el uso).
2. **Un bug visual visible**: el banner "Paso sugerido" de Exposición aparece vacío cuando la jerarquía está vacía (`display:flex` del CSS anula el atributo `hidden`).
3. **Brújula (burbuja + avatar) solapa la barra de pestañas y campos de formulario en ≤480px**, en todas las pantallas móviles revisadas.
4. **Arranque saturado**: primer uso muestra a la vez modal de info, onboarding, badge offline y saludo del avatar (4 capas de atención compitiendo).
5. **Inconsistencias estéticas**: botón "Sugerir habilidad" violeta fuera de paleta con pulso infinito, controles de formulario con accent azul del navegador junto a sliders teal, y emojis residuales en toasts/onboarding/glosario pese a la migración SVG declarada.

En fidelidad ACT el producto es sólido (clarificación por mazo, diana tipo bullseye, acción comprometida con barreras y habilidades, defusión con hojas que *regresan*, exposición con disposición y puntuación por interferencia, TIP/DBT, avisos de crisis y criterio de seguridad). Quedan tres matices clínicos: el logro "Alineación plena (100%)" contradice el principio de valores-como-dirección, la validación SMART obliga a marcar todo (invita a tic mecánico en vez de reflexión) y el registro de exposición guarda como "antes" la puntuación inicial y no la última vigente.

---

## A. Estado de los hallazgos de la revisión anterior (2026-07-18)

| Ref. anterior | Hallazgo | Estado |
|---|---|---|
| B0 | SW sin `dom.js`/`illustrations.js` (offline muerto) | ✅ Resuelto + script `scripts/check-sw-assets.js` (pasa); CACHE v19 |
| B1 | `style.css` 2 324 líneas con duplicados/muertos | ◐ Mejorado: 3 341 líneas pero sin duplicados de `.values-grid`/`.carousel-dots`; quedan muertos puntuales (ver B14) |
| B2 | Export terapeuta incompleto | ✅ Resuelto (`export.js`: valor, área, fecha, barreras int./ext. con habilidad y plan) |
| B3 | Sugeridor proponía opción inexistente | ✅ Resuelto (normaliza acentos; solo opciones del select) |
| B4 | Toasts pisados | ✅ Resuelto (timer único + duración proporcional) |
| B5 | MutationObserver de la Diana | ✅ Resuelto (eliminado; `initBullseye()` sin parámetro fantasma) |
| B6 | Filtro "Solo Top 10" no expulsaba la carta | ✅ Resuelto (`toggleValue` re-renderiza) |
| B7 | Renombrar valor desvincula compromisos | ◐ Parcial: sincroniza `actions`, **no** `exposureItems` (ver B11) |
| B8 | `galaxy.js` sin guarda de canvas | ✅ Resuelto |
| B9 | `prompt()`/`confirm()` nativos | ✅ Resuelto (`showPromptModal`/`showConfirmModal`) |
| B10 | Restos muertos SOS | ◐ Parcial: HTML limpio; `dom.js:48` y `sos.js:167` aún referencian `sosTapArea` |
| B11 | Respaldo sin validación profunda | ✅ Resuelto (`validateBackup` con forma por elemento) |
| B12 | Accesibilidad restante (reduced-motion, aria-pressed, asa) | ✅ Resuelto |
| C5/C6 | Emojis y partículas fuera de paleta | ◐ Parcial: SVG propio en UI; quedan emojis en textos (ver B9) y partículas ya tematizadas ✅ |
| C7/C8 | Cabecera móvil y avatar | ◐ Parcial: menú "⋯" ✅; avatar minimizable/ocultable ✅ pero la burbuja sigue solapando (ver B4) |
| D2/D5 | Historial Diana y `.ics` | ✅ Resueltos |
| E3/E4 | Iconos PWA e infraestructura | ◐ Parcial: README/LICENSE/ESLint/Playwright ✅; **sin CI**; iconos siguen pesando 616 KB |

---

## B. Hallazgos de esta revisión

### B1. Escape roba el foco al menú de cabecera desde cualquier contexto — **alto**

`main.js` (`initHeaderMenu`) registra `document.addEventListener("keydown")` que ante Escape ejecuta `hideMenu()` y `toggleBtn.focus()` **sin comprobar si el menú está abierto**. Consecuencia: cerrar el overlay SOS, un modal o el onboarding con Escape teleporta el foco al botón "⋯" del header, anulando la restauración de foco de `attachModalKeyboard` y dejando al usuario de teclado perdido fuera del diálogo. Corrección: early-return si `!menu.classList.contains("active")`.

### B2. Listeners táctiles acumulados en el Top 10 — **alto**

`ui_values.js`: `renderActiveList()` termina con `addTouchReorder(el.list)`, pero `el.list` es el mismo `<ul>` persistente (solo se limpia su `innerHTML`). Cada render (cada agregar/quitar/reordenar) añade un juego nuevo de `touchstart/touchmove/touchend/touchcancel`. Tras N interacciones, un solo arrastre táctil crea N fantasmas y dispara `reorderValues` N veces: el orden final queda barajado y la memoria crece. Corrección: registrar los listeners una sola vez (flag o `AbortController` por elemento) o mover `addTouchReorder` a `initValuesModule`.

### B3. Banner "Paso sugerido" vacío con jerarquía vacía — **medio (visual)**

`exposure.js` oculta el banner con `banner.hidden = true`, pero `.next-step-banner { display: flex; }` (`style.css:1517`) tiene precedencia sobre el atributo `hidden`. Captura `08-mobile-miedos.png`: caja "PASO SUGERIDO / Practicar este" sin texto con cero situaciones. Corrección: `.next-step-banner[hidden] { display: none; }` o usar clase.

### B4. Brújula solapa navegación y campos en móvil — **medio**

En las 7 capturas móviles la burbuja de diálogo tapa la barra de pestañas (oculta la pestaña activa) y el avatar flota sobre inputs (búsqueda en Valores, campo de hoja en Hojas, select en Sendero). `pointer-events: none` evita bloquear clics, pero visualmente cubre controles primarios: es el problema C8/A1 de revisiones anteriores sin resolver de fondo. Corrección de fondo propuesta en PLAN_ESTETICA: en ≤768px la burbuja como franja fija inferior por debajo del contenido interactivo, o `IntersectionObserver` que la suprima cuando solape CTAs.

### B5. Primer arranque con cuatro capas simultáneas — **medio (carga cognitiva)**

Secuencia actual: badge offline a los 500 ms (`offlineIndicator.js`), modal "Sobre esta herramienta" a los 500 ms (`main.js`), onboarding a los 800 ms (`onboarding.js`) y saludo del avatar a los 1 000 ms (`avatar.js`). Captura `01-first-launch-desktop.png`: onboarding encima del modal de info apilado detrás. Corrección: cadena única — onboarding primero; al cerrarlo, saludo del avatar; el modal de info solo desde el menú; el badge offline solo cuando realmente no hay conexión o al guardar.

### B6. El estado vacío promete tarjetas clicables que no lo son — **medio (UX)**

`renderActiveList` dice: "Selecciona valores de la baraja inferior **pulsando en sus tarjetas**…", pero `renderCards` solo vincula el botón "Agregar/Quitar"; pulsar la tarjeta no hace nada. El onboarding repite la misma promesa. Corrección preferida: hacer la tarjeta completa accionable (`role="button"`/`tabindex` o click delegado en `.card` que alterne), manteniendo los botones de editar/borrar exclusivos de valores personalizados.

### B7. Paleta inconsistente: violeta fuera de marca y accents azules del navegador — **medio (estética)**

- `.btn-suggest` (`style.css:1217`): degradado a `#a78bfa` (violeta) + `animation: pulse 2s infinite`; es el único elemento no-teal de toda la UI y pulsa sin parar (captura `06-mobile-sendero.png`).
- `accent-color: var(--primary)` solo cubre `.slider-row input[type="range"]` (991) y `.willingness-check input[type="checkbox"]` (1495). El checkbox "Mostrar números" de la Diana y el slider de volumen del ruido marrón quedan con el azul por defecto del navegador (capturas `05` y `09`). Corrección: regla global `input[type="checkbox"], input[type="range"] { accent-color: var(--primary); }` y re-tematizar `.btn-suggest` (teal + sin pulso infinito, o pulso solo al hover/focus).

### B8. Sendero en móvil: campos gemelos truncados y bloque SMART denso — **medio (UX)**

`.form-row.two` (`style.css:1428`) no apila en pantallas chicas: a 375px las barreras internas/externas muestran dos inputs lado a lado con placeholders cortados ("Ej: falta de transp…", "Plan: pedir ayud…"). Además el formulario completo (select + textarea + 2 selects + fecha + 4 cartas SMART + 3 recursos + 2 secciones de barreras) es la pantalla de mayor carga cognitiva de la app; el gate actual exige marcar S, M, A, T y ≥1 recurso para poder continuar, lo que invita a tic mecánico en lugar de reflexión clínica. Corrección: media query que apile `.form-row.two` bajo 560px; convertir SMART en divulgación progresiva (acordeón "Revisar criterios SMART" con resumen de estado) y cambiar el gate por guía: permitir preparar el compromiso mostrando qué criterios faltan y por qué importan.

### B9. Emojis residuales tras la migración SVG — **medio (consistencia)**

Quedan en: toasts de `main.js` (💾 ✅ ❌ 🎉 🟢 🔴), `ui_path.js` (⚠️), `notifications.js` (🔔 ⏳ 🎯 🌬️), `offlineIndicator.js` (✅ 💾 🔄), `onboarding.js` (🌲🧭🔒1️⃣…🌟 y campo `icon`), `glossary.js` (📖), `leaves.js` (🍃 en cada hoja), banner de actualización del SW (✨) y el toast de cierre del onboarding (`🚀`, `onboarding.js:168`); el toast de logro de `achievements.js` ya no lleva emoji. Renderizan distinto por plataforma y contradicen el set SVG propio ya existente (`icons.js`). Corrección: sustituir por `renderIcon()` o eliminar el glifo (los toasts no necesitan icono).

### B10. Glosario y onboarding sin semántica de diálogo — **medio (accesibilidad)**

A diferencia de los modales de `utils.js` (role/aria-modal/focus trap), `showGlossary()` y `showOnboarding()` crean overlays sin `role="dialog"`, sin `aria-modal`, sin trampa de foco y con `modal.focus()` sobre un `<div>` no enfocable: el Escape propio no dispara hasta que el foco entra por clic/Tab, y los lectores de pantalla no anuncian el diálogo ni inertizan el fondo. Corrección: reutilizar `attachModalKeyboard` + atributos, enfocar el primer control y restaurar foco al cerrar. Faltan además: enlace "saltar al contenido" y navegación por flechas dentro del menú "⋯" (patrón ARIA menu).

### B11. Integridad de datos de exposición y sincronización de renombres — **bajo**

- `saveExposureLog` guarda `interferenceBefore: currentItem.interference` (puntuación **inicial**) en lugar de `getCurrentInterference(item)` (la vigente tras prácticas previas); `finishDuringStage` pre-rellena "después" con la inicial también. En re-prácticas, la serie antes→después del registro terapéutico no encadena.
- `editCustomValue` sincroniza `LS.actions` al renombrar pero no `LS.exposureItems` (guardan el valor por nombre): la jerarquía conserva el nombre viejo.

### B12. Notificaciones y logros: funciones muertas o sin cablear — **bajo**

- `requestNotificationPermission()` nunca se llama: sin permiso previo, las notificaciones nativas (logros, recordatorios) jamás aparecen y nadie puede activarlas desde la UI.
- `checkActions`/`checkBullseyeUpdate` re-disparan el mismo aviso en cada intervalo (60 min por defecto) sin dedupe ni snooze: ruido garantizado con la app abierta.
- `updateReminderConfig()` y `getAchievementList()` no tienen llamadores: no existe UI de configuración de recordatorios ni panel de logros (el README anuncia "Logros" como módulo; hoy solo existen toast+confeti). Decidir: construir el panel de logros y el ajuste de recordatorios, o podar el código muerto.

### B13. Precache del SW frágil y silencioso — **bajo (robustez)**

`sw.js`: `cache.addAll(ASSETS).catch(() => {})` es todo-o-nada y traga el error; si un solo asset falla (404 puntual, cuota), la instalación queda sin precache y el modo offline muere sin ningún aviso en consola. Corrección: `Promise.allSettled` con `cache.put` por asset + `console.warn` de los fallidos.

### B14. Deuda de mantenimiento — **bajo**

- Sin CI: lint, tests y `check-sw-assets` existen pero nada los ejecuta en push/PR (`.github/workflows` no existe).
- Iconos PWA: 341 KB + 220 KB + 54 KB = 616 KB precacheados (compresibles a <80 KB totales).
- `style.css` (3 341 líneas): selectores muertos `.card-container:hover .card-face::after` y `.marker:hover` (2184-2190), comentario "Storybook Brújula (Moomin Style)" (1058), parches `!important` de `.card-container`/`.card-title` (2468-2476) que deberían vivir en la definición base; 25 `!important` en total.
- Menores: la tabla fallback de la Diana pierde su `<thead>` al actualizarse (`updateChart`); `audio.js` y `sos.js:69` lanzan TypeError si el navegador no tiene `AudioContext`; Hojas no limita lanzamientos manuales (`MAX_LEAVES_ON_STREAM` solo aplica a regresos); los timers de exposición siguen corriendo al cambiar de pestaña; `target="_blank"` del footer sin `rel="noopener"`.

---

## C. Evaluación clínica (fidelidad ACT/DBT)

**Fortalezas** (verificadas en código y capturas): mazo de 58 valores con dominios (clarificación tipo VSQ); diana con escala invertida explicada (100 = centro) e historial fechado; acción comprometida con barreras internas→habilidad de mindfulness y externas→plan; defusión "Hojas en el Agua" con pensamientos que **regresan** (modela correctamente el ejercicio clínico, con guía y aterrizaje); exposición puntuada por *interferencia con el valor* (no SUDs), con disposición declarada como requisito de inicio, metáforas clásicas, criterio de seguridad por trauma y registro centrado en la acción; SOS con anclaje sensorial/cognitivo/somático y TIP con aviso médico; avisos de crisis y de no-sustitución profesional visibles y bien redactados; privacidad local explicada en onboarding.

**Matices a corregir**:
1. **C1 — Logro "Alineación plena" (100%)**: celebrar el 100 en un área contradice "los valores son direcciones, no metas" (la app misma lo enseña). Reencuadrar el logro como constancia o retirarlo.
2. **C2 — Gate SMART absoluto**: exigir S+M+A+T+R para continuar convierte una herramienta reflexiva en un formulario que se marca en automático; mejor mostrar criterios faltantes con explicación y dejar la decisión al usuario (o al terapeuta).
3. **C3 — Cadena antes→después** del registro de exposición (ver B11): sin ella, la gráfica de progreso que revisaría un terapeuta no encadena entre sesiones.

---

## D. Carga cognitiva por módulo (revisión visual)

| Módulo | Veredicto | Nota |
|---|---|---|
| Cabecera + menú ⋯ | ✅ Bueno | 9 acciones secundarias colapsadas; falta navegación por flechas |
| Valores | ✅ Bueno | Estados vacíos guiados; corregir promesa de tarjeta clicable (B6) |
| Diana | ✅ Bueno | Escala explicada con anclas; checkbox "Mostrar números" fuera de paleta (B7) |
| Sendero | ⚠️ Denso | Formulario largo + gate SMART (B8); placeholders truncados en móvil |
| Hojas | ✅ Excelente | Guía clínica plegable, aterrizaje en 3 preguntas; avatar solapa el input (B4) |
| Miedos | ✅ Bueno | Wizard de 3 fases claro; banner vacío (B3) |
| SOS | ✅ Bueno | Jerarquía clara: 3 acciones primarias grandes + secundarias; aviso de crisis arriba |
| Onboarding | ✅ Bueno | 8 pasos explícitos con objetivo por paso; apilado con otros popups (B5) y con emojis (B9) |

---

## E. Accesibilidad (WCAG 2.2 AA)

Cumple: roles/estados de tabs con flechas, modales de `utils.js` con trampa de foco y restauración, `aria-pressed` en tema/sonido, `aria-label` en iconos, `aria-hidden` en asa de drag, `prefers-reduced-motion` en animaciones GSAP/canvas/gráficas, contraste corregido en ambos temas, foco visible, textos en español con `lang="es"`.

Pendiente: B1 (foco), B10 (semántica de diálogos, skip link, flechas en menú), B7 parcialmente (indicador de estado del checkbox de volumen solo por color azul/teal no es problema AA, pero el pulso infinito de `.btn-suggest` es movimiento distractor evitable).

---

## Plan de corrección por fases

Esfuerzo: **S** < 1 h · **M** 1-4 h · **L** > 4 h. Cada tarea tiene su issue en `bd` (referencia entre paréntesis).

### Fase 0 — Bugs que bloquean el uso clínico
| # | Tarea | Ref | Esfuerzo |
|---|---|---|---|
| 0.1 | Escape: early-return si el menú no está abierto | B1 | S |
| 0.2 | Listeners táctiles del Top 10 una sola vez | B2 | S |
| 0.3 | `.next-step-banner[hidden] { display:none }` | B3 | S |
| 0.4 | Pruebas Playwright nuevas: Escape no roba foco; reorder táctil repetido conserva orden; banner oculto con jerarquía vacía | B1-B3 | M |

### Fase 1 — UX y accesibilidad visibles
| # | Tarea | Ref | Esfuerzo |
|---|---|---|---|
| 1.1 | Brújula en franja inferior fija en ≤768px (o supresión por solape) | B4 | M |
| 1.2 | Secuencia de arranque: onboarding → saludo; info solo desde menú; badge solo offline/guardado | B5 | S |
| 1.3 | Tarjetas del mazo clicables + ajustar textos de estado vacío/onboarding | B6 | S |
| 1.4 | Semántica de diálogo en glosario/onboarding + skip link + flechas en menú ⋯ | B10 | M |
| 1.5 | Apilar `.form-row.two` en móvil; SMART como revisión progresiva con guía en vez de gate | B8, C2 | M |

### Fase 2 — Estética y datos clínicos
| # | Tarea | Ref | Esfuerzo |
|---|---|---|---|
| 2.1 | `accent-color` global + re-tematizar `.btn-suggest` sin pulso infinito | B7 | S |
| 2.2 | Erradicar emojis restantes (toasts, onboarding, glosario, badge, hojas, banner SW) | B9 | M |
| 2.3 | Encadenar interferenceBefore/After vigente + sincronizar renombres con exposureItems | B11, C3 | S |
| 2.4 | Reencuadrar o retirar logro "Alineación plena" | C1 | S |

### Fase 3 — Funciones huérfanas y robustez
| # | Tarea | Ref | Esfuerzo |
|---|---|---|---|
| 3.1 | Panel de logros visible o poda de `getAchievementList`; permiso de notificaciones + snooze/dedupe o poda de config muerta | B12 | M |
| 3.2 | Precache SW por asset con `allSettled` y warn | B13 | S |
| 3.3 | Menores: thead del fallback, guarda de AudioContext, límite de hojas manuales, timers de exposición al cambiar de pestaña, `rel="noopener"` | B14 | S |

### Fase 4 — Infraestructura y limpieza
| # | Tarea | Ref | Esfuerzo |
|---|---|---|---|
| 4.1 | CI GitHub Actions: lint + Playwright + check-sw-assets | B14 | M |
| 4.2 | Comprimir iconos PWA (<80 KB totales) | B14 | S |
| 4.3 | Poda final de `style.css` (muertos, comentario moomin, `!important` a definiciones base) y restos `sosTapArea` | B14, A-B10 | M |

**Orden recomendado**: Fase 0 completa primero (son 3 parches pequeños + tests que blindan la regresión). La 1.1 y la 1.2 son las que más cambian la percepción clínica en móvil. La 4.1 puede adelantarse en paralelo: habría detectado B3 automáticamente si existiera una prueba de "jerarquía vacía".

---

## F. Verificación de esta revisión (2026-11-26)

Re-verificación independiente sobre el commit `7689e86` (el código no cambia desde 2026-11-07). Puertas de calidad: `npm run lint` limpio, `npm test` 9/9 (19.4 s), `node scripts/check-sw-assets.js` OK. Capturas nuevas en `.qwen/tmp/shots` (11: desktop, móvil 375px, dark y con datos).

| Hallazgo | Evidencia de verificación |
|---|---|
| B1 Escape roba foco | Código: `main.js:110-115` — `keydown` Escape → `hideMenu()` + `toggleBtn.focus()` sin comprobar `menu.classList.contains("active")` |
| B2 Listeners táctiles acumulados | Código: `ui_values.js:380` llama `addTouchReorder(el.list)` al final de cada `renderActiveList()`; `el.list.innerHTML = ""` solo limpia hijos, el `<ul>` persiste |
| B3 Banner vacío visible | Código: `exposure.js:280` `banner.hidden = true` vs `style.css:1517` `display:flex` sin regla `[hidden]`. Captura `08-mobile-miedos.png`: caja "PASO SUGERIDO / Practicar este" sin texto |
| B4 Brújula solapa | Capturas `04`-`09`: la burbuja (`style.css:3090-3120`, `top:104px` en ≤640px) cubre la barra de pestañas y el avatar flota sobre selects e inputs |
| B5 Arranque saturado | Código: `main.js:179` (500 ms), `offlineIndicator.js:73` (500 ms), `onboarding.js:179` (800 ms), `avatar.js:137` (1 000 ms). Captura `01-first-launch-desktop.png` |
| B6 Tarjetas no clicables | Código: `ui_values.js:122-125` solo `.select-btn` recibe click; la carta es `role="article"`. El estado vacío (`ui_values.js:322`) promete "pulsando en sus tarjetas" |
| B7 Paleta inconsistente | Código: `style.css:1217-1227` gradiente a `#a78bfa` + `pulse 2s infinite`; `accent-color` solo en 991 y 1495. Capturas `05` (checkbox de la Diana azul del navegador) y `06` (botón violeta) |
| B8 Sendero móvil | Código: `.form-row.two` (`style.css:1428-1437`) sin media query de apilado; gate absoluto en `ui_path.js:126`. Captura `06`: placeholders truncados lado a lado |
| B9 Emojis residuales | 27 coincidencias en `ui_path.js`, `onboarding.js`, `offlineIndicator.js`, `notifications.js`, `main.js`, `leaves.js` y `glossary.js`; visibles en capturas `01`, `05`, `06` y `08` |
| B10 Diálogos sin semántica | Código: `glossary.js:59-103` y `onboarding.js:55-145` sin `role="dialog"`/`aria-modal`, con `keydown` y `focus()` sobre un `<div>` no enfocable |
| B11 Cadena de exposición | Código: `exposure.js:416` `interferenceBefore: currentItem.interference`; `editCustomValue` (`ui_values.js:245-262`) sincroniza `LS.actions` pero no `LS.exposureItems` |
| B12 Funciones huérfanas | `requestNotificationPermission` (`notifications.js:19`), `updateReminderConfig` (`:165`) y `getAchievementList` (`achievements.js:180`) sin llamadores en todo `src/` |
| B13 Precache frágil | `sw.js` install: `cache.addAll(ASSETS).catch(() => {})` |
| B14 Deuda | Sin `.github/` (CI); iconos 616 536 B; 25 `!important`; comentario Moomin en `style.css:1058`; selectores hover muertos en 2184-2190; `updateChart` (`bullseye.js:351-377`) reescribe `table.innerHTML` sin `<thead>`; `index.html:760` sin `rel="noopener"`; `sosTapArea` en `dom.js:48` y `sos.js:167` |

**Correcciones al texto de la revisión detectadas al verificar**: el toast de logro de `achievements.js` ya no lleva emoji (B9 citaba uno inexistente); a cambio `onboarding.js:168` emite `🚀` al cerrar. La falta de guarda de `AudioContext` también afecta a `sos.js:69`, no solo a `audio.js`.

**Conclusión**: ningún hallazgo fue desmentido por el código ni por las capturas. Los 16 issues abiertos de `bd` y el plan por fases siguen vigentes tal cual; la Fase 0 continúa siendo el punto de entrada.

---

## G. Actualización de estado (2026-12-23, commit `79085f0` / PR #27)

Tras el cierre de las fases anteriores y los PRs #25, #26 y #27:

- **Puertas de calidad**: `npm run lint` limpio, `node scripts/check-sw-assets.js` OK, `npm test` **54/54 pruebas en verde** (`smoke.spec.js`, `flow.spec.js`, `regression.spec.js`), CI configurado en `.github/workflows/ci.yml` y Service Worker en **`valores-del-valle-v32`**.
- **Hallazgos resueltos**:
  - **B1–B3**: Escape ya no roba el foco al menú; listeners táctiles del Top 10 registrados una sola vez; banner "Paso sugerido" oculto con jerarquía vacía.
  - **B4–B6**: Globo de la Brújula reubicado en cabecera / sin solape invasivo en móvil; arranque secuenciado; tarjetas del mazo clicables.
  - **B7–B10**: `accent-color` global y `.btn-suggest` alineado a la paleta; Sendero apilado en móvil y SMART como guía progresiva no bloqueante; emojis erradicados de la UI por SVG (`src/icons.js`, `src/art.js`, `src/scenes.js`); semántica de diálogo (`role="dialog"`, `aria-modal`, trap de foco) y navegación por flechas en el menú.
  - **B11–B13, C1–C3**: Exposición encadena interferencia vigente y sincroniza renombres; panel de "Mis logros" (`src/achievements.js`) y botón de permiso/dedupe de notificaciones cableados; precache de `sw.js` con `Promise.allSettled`.
  - **B14 (parcial)**: CI en GitHub Actions activo, `style.css` depurado, `sosTapArea` eliminado, `<thead>` del fallback de la Diana preservado.
- **Lo único realmente pendiente** (registrado en Beads y en los documentos de seguimiento):
  1. **Iconos PWA (`valores-699` reabierto)**: `icon-192.png` (54 KB), `icon-512.png` (341 KB) e `icon-maskable-512.png` (220 KB) siguen sumando **616 KB** sin comprimir.
  2. **`updateReminderConfig()` (`valores-d9w` nota)**: aún sin UI de configuración de recordatorios en `src/notifications.js` (decidir si se expone o se poda).
  3. **Arte y audio (`ASSETS_PENDIENTES.md`)**: `AREA-01 a 04` (redibujar iconos de área en SVG 24×24) y `AUDIO-01` (audio de arroyo opcional en bucle).
  4. **Revisión clínica del mazo (`VALORES_REVISION.md`)**: decidir sobre los 12 candidatos para ampliar y los 6 puntos abiertos (Conformidad, Mindfulness, Asertividad/Autoconciencia/Autocontrol, Poder, redacción neutral en género y procedencia).
