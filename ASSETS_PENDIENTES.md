# Registro de assets

Lo que falta por crear y lo que ya está dibujado con código. La app funciona sin las pendientes.

**Criterios comunes**
- Estilo: ilustración suave, contorno fino, paleta pastel de `style.css` (`--pastel-*`, `--ink-*`).
- Sin texto dentro de la imagen. Fondo transparente, salvo los que se indican.
- Deben leerse sobre tema claro y oscuro.
- Al añadir un archivo: guardarlo en `assets/` y listarlo en `ASSETS` de `sw.js` (con nueva versión de caché) para que funcione sin conexión.

## Pendientes

Ninguna pieza obligatoria pendiente.

## Resueltos con dibujo o síntesis en código

Se pueden usar tal cual. Si algún día hay arte o audio propio, se sustituye en el lugar indicado.

| ID | Pieza | Dónde vive | Medida si se sustituye |
| --- | --- | --- | --- |
| AREA-01 a 04 | Siluetas SVG 24×24 simples para Trabajo, Relaciones, Crecimiento y Ocio con color `--area-*` | `src/bullseye.js` (`injectIcons()`) + `src/icons.js` | SVG 24×24 |
| AREA-05 a 08 | Ilustración de fondo de cada cuadrante de la Diana | `assets/trabajo_educacion.png`, `relaciones.png`, `crecimiento.png`, `ocio.png`; `.bullseye-scenes` en `index.html` y `style.css` | PNG 384×384 |
| AUDIO-01 | Arroyo suave en bucle sintetizado con Web Audio API (0 KB, opcional, apagado por defecto, se pausa al salir de Hojas) | `src/leaves.js` (`#streamAudioBtn`) | OGG y M4A, 30–60 s, <500 KB |
| HOJA-01 a 04 | Hojas del arroyo; la 04 es la del pensamiento que regresa. Centro despejado para el texto | `src/art.js` | 480×216 |
| RAMA-01 | Rama de las orillas | `src/art.js` | 270×78 |
| RIO-01 | Orillas con pasto y piedras, repetibles; en tema oscuro se atenúan | `assets/orilla.svg` | 300×30 |
| MIEDO-01 y 02 | El monstruo y la cuerda; pasajeros en el autobús | `src/scenes.js` | 240×150 |
| INTRO-01 a 05 | Una escena por pantalla de bienvenida | `src/scenes.js` | 240×150 |
| VACIO-01 a 03 | Estados vacíos de Top 10, Sendero y Miedos | `src/scenes.js` | 240×90 |
| BRUJULA-01 | Poses: escucha, saludo y sorpresa | `#avatarBox` en `index.html` | Mismas capas |
| LOGRO-01 a 08 | Icono y color por logro; candado si está pendiente | `src/achievements.js` | 40×40 |
| SOS-01 | Pies con el talón que se ilumina | `.foot` en `style.css` | 100×110 |
| HOJA-05 | Hojas de la celebración | `src/achievements.js` | 24×24 |

Antes de usar cualquier recurso de terceros, anotar aquí autoría y licencia.
