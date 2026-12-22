# Registro de assets por crear

Piezas fijas que hoy se resuelven con código, con un icono genérico o que no existen. La app funciona sin ellas.

**Criterios comunes**
- Estilo: ilustración suave, contorno fino, paleta pastel de `style.css` (`--pastel-*`, `--ink-*`).
- Sin texto dentro de la imagen. Fondo transparente, salvo los que se indican.
- Deben leerse sobre tema claro y oscuro.
- Al añadir un archivo: guardarlo en `assets/` y listarlo en `ASSETS` de `sw.js` (con nueva versión de caché) para que funcione sin conexión.

## Prioridad alta

| ID | Pieza | Formato y tamaño | Dónde se conecta |
| --- | --- | --- | --- |
| HOJA-01, 02, 03 | Tres hojas verdes horizontales, punta a la derecha. Centro despejado: encima va texto oscuro (`#12351F`) de hasta 3 líneas. Se estiran a lo ancho (130–230 px), así que sin detalle fino en los bordes | SVG, o WebP 480×216 | `src/art.js`, `LEAF_SPRITES[n].src` |
| HOJA-04 | Hoja de otoño para el pensamiento que regresa. Texto encima `#54300A`. No debe parecer una alarma | Igual que las anteriores | `src/art.js`, `LEAF_RETURN_SPRITE.src` |
| RAMA-01 | Rama que asoma desde la orilla; se voltea en vertical para la orilla inferior | SVG, o WebP 270×78 | `src/art.js`, `BRANCH_SPRITE.src` |
| AREA-01 a 04 | Redibujar los iconos de Trabajo, Relaciones, Crecimiento y Ocio: los actuales son PNG detallados que a 22 px no se distinguen. Silueta simple, un color por área (`--area-*`) | SVG 24×24 | `src/bullseye.js`, `injectIcons()` |

## Prioridad media

| ID | Pieza | Formato y tamaño | Dónde se conecta |
| --- | --- | --- | --- |
| RIO-01 | Orillas del arroyo (superior e inferior) con piedras y pasto, repetibles en horizontal; versión clara y oscura | WebP 1200×90, dos por tema | `.stream-canvas` en `style.css` |
| MIEDO-01 | Metáfora del monstruo y la cuerda: imponente, no aterrador | SVG, o WebP 720×400 | `METAPHORS` en `src/exposure.js`, sobre `#exposureMetaphorText` |
| MIEDO-02 | Metáfora de los pasajeros en el autobús | Igual que la anterior | Igual que la anterior |
| SOS-01 | Par de pies (o huellas) con el talón como capa separada para animarlo | SVG 100×110 | `.foot` en `style.css`, `#metronomeBeat` en `index.html` |
| INTRO-01 a 05 | Una escena por pantalla de bienvenida: brújula, valores, sendero, momentos difíciles, privacidad | SVG 240×180 | `ONBOARDING_STEPS` en `src/onboarding.js` |
| BRUJULA-01 | Poses de la Brújula: saludo, escucha, celebración discreta | SVG con las mismas capas (`eyes`, `mouths`, `needle`) | `#avatarBox` en `index.html` |

## Prioridad baja

| ID | Pieza | Formato y tamaño | Dónde se conecta |
| --- | --- | --- | --- |
| LOGRO-01 a 08 | Una insignia por logro; bloqueada se muestra en gris | SVG 40×40 | Lista «Mis logros» en `src/achievements.js` |
| HOJA-05 | Hojas pequeñas para la celebración | SVG 24×24, tres variantes | Celebración en `src/achievements.js` |
| VACIO-01 a 03 | Estados vacíos: Top 10, Sendero, Miedos | SVG 160×120 | `.empty-state-item` |
| AUDIO-01 | Arroyo suave en bucle, opcional y apagado por defecto | OGG y M4A, 30–60 s, menos de 500 KB | Nuevo control en Hojas |

Antes de usar cualquier recurso de terceros, anotar aquí autoría y licencia.
