# Valores del Valle 🌲

**Valores del Valle** es una aplicación web progresiva (PWA) de autoexploración y crecimiento personal basada en los marcos teóricos de la **Terapia de Aceptación y Compromiso (ACT)** y la **Terapia Dialéctica Conductual (DBT)**. 

La aplicación funciona 100% offline, permitiendo al usuario explorar sus valores, evaluar sus áreas de vida clave, definir planes de acción y utilizar técnicas de regulación emocional en cualquier momento, sin necesidad de conexión a internet.

---

## 🌟 Módulos Principales

1. **Mazo de Valores (Exploración):**
   - Descubre e identifica qué es lo más importante en tu vida a través de un sistema interactivo de cartas ordenadas por áreas (Trabajo y Educación, Relaciones, Crecimiento Personal, Ocio).
   - Puedes buscar y filtrar cartas, además de crear tus propios valores personalizados.

2. **Top 10 (Ranking):**
   - Elige y ordena tus 10 valores principales mediante una interfaz interactiva y accesible que permite reordenar arrastrando (`≡`) o mediante botones direccionales (▲▼).

3. **La Diana (Evaluación):**
   - Evalúa tu grado de alineación actual (de 0 a 100) en las cuatro áreas de la vida arrastrando los puntos, tocando la diana o con las barras.
   - Guarda tu historial para observar tu evolución a lo largo del tiempo en un gráfico de línea y en tabla. El área más lejana puede pasar directo al Sendero.

4. **El Sendero (Compromiso):**
   - Convierte tus valores en pasos pequeños y revisables con una lista SMART opcional (Específico, Significativo, Adaptativo, con Recursos y con fecha).
   - Marca, deshaz o reprograma cada paso; lo pendiente aparece primero.
   - Identifica barreras internas (con sugerencia de habilidades de Mindfulness) y externas (con planes de acción concretos).
   - Añade recordatorios descargables en formato `.ics` para tu calendario.

5. **SOS (Regulación Emocional):**
   - Herramientas interactivas para situaciones de desborde emocional.
   - Respiración cuadrada y pausada con guía visual, 5-4-3-2-1, categorías, talones, relajación muscular y ruido marrón de fondo.

6. **Miedos y Exposición (Exposición basada en valores):**
   - Construye tu propia jerarquía de exposición vinculando cada situación temida con el valor que defiendes al enfrentarla, y ordénala por cuánto te aleja de ese valor (0-100).
   - Practica cada exposición en tres fases (preparación, durante y después) acompañado de metáforas de ACT ("El Forcejeo con el Monstruo", "Pasajeros en el Autobús") y recordatorios de defusión.
   - Registra tu progreso con la interferencia antes/después y una reflexión enfocada en la acción según valores, no en la ausencia de ansiedad.

7. **Hojas en el Agua (Defusión):**
   - Suelta pensamientos en hojas que flotan, elige la velocidad de la corriente y guarda tus reflexiones; la acción que elijas puede pasar al Sendero.

8. **Tu camino, Logros y Glosario:**
   - Una tarjeta en Valores sugiere el siguiente paso útil según lo que ya hiciste.
   - Desbloquea logros interactivos a medida que progresas y accedes a un glosario integrado de conceptos clave.

---

## 🛠️ Arquitectura y Flujo de Módulos

La aplicación está construida con arquitectura modular en Javascript nativo moderno (ES modules) y utiliza `localStorage` para la persistencia local de los datos.

```mermaid
graph TD
    index.html --> src/main.js
    src/main.js --> src/dom.js
    src/main.js --> src/onboarding.js
    src/main.js --> src/ui_values.js
    src/main.js --> src/ui_path.js
    src/main.js --> src/exposure.js
    src/main.js --> src/bullseye.js
    src/main.js --> src/leaves.js
    src/main.js --> src/sos.js
    src/main.js --> src/audio.js
    src/main.js --> src/avatar.js
    src/main.js --> src/guide.js
    src/main.js --> src/achievements.js
    src/main.js --> src/notifications.js
    src/main.js --> src/offlineIndicator.js
    src/main.js --> src/glossary.js
    src/main.js --> src/export.js
    src/main.js --> sw.js

    src/ui_values.js --> src/values.js
    src/ui_values.js --> src/utils.js
    src/ui_values.js --> src/illustrations.js
    src/ui_values.js --> src/icons.js
    src/ui_values.js --> src/scenes.js

    src/leaves.js --> src/art.js
    src/exposure.js --> src/scenes.js
    src/onboarding.js --> src/scenes.js
    src/ui_path.js --> src/utils.js
    src/bullseye.js --> src/utils.js
```

### Grafo de Dependencias Clave:
- **`src/dom.js`:** Concentra las referencias a los elementos del DOM en un diccionario reutilizable (`el`).
- **`src/utils.js`:** Funciones compartidas de `localStorage` (`LS`), mensajes dinámicos (`toast`) y modales accesibles (`showPromptModal`, `showConfirmModal`, `attachModalKeyboard`).
- **`src/art.js`, `src/scenes.js`, `src/icons.js`:** Ilustraciones SVG en código, escenas de bienvenida/estados vacíos e iconografía consistente.
- **`src/guide.js`:** Tarjeta de siguiente paso sugerido ("Tu camino") según el progreso guardado.
- **`galaxy.js`:** Motor independiente que dibuja el fondo temático en Canvas.
- **`sw.js`:** Service Worker responsable de la caché (`valores-del-valle-v35`) y del funcionamiento offline resiliente (`Promise.allSettled`).

### Pruebas y calidad
```bash
node scripts/check-sw-assets.js   # Verifica que todos los módulos JS estén precacheados en sw.js
npm run lint                      # ESLint sobre src/**/*.js
npm test                          # 54 pruebas E2E en Playwright (smoke, flow, regression)
```
Estas tres comprobaciones también se ejecutan automáticamente en `.github/workflows/ci.yml`.

---

### Lista de valores
El mazo, los candidatos para ampliarlo y los puntos abiertos están en [`VALORES_REVISION.md`](VALORES_REVISION.md).

### Arte provisional
Hojas y rama se dibujan con código en `src/art.js`. El arte definitivo por crear está registrado en [`ASSETS_PENDIENTES.md`](ASSETS_PENDIENTES.md).

---

## 📦 Despliegue Local y Ejecución

Al ser una aplicación estática y modular, puedes ejecutarla localmente de forma sencilla:

1. Clona el repositorio:
   ```bash
   git clone https://github.com/pataforista/valores.git
   ```
2. Inicia un servidor web local en el directorio del proyecto (los módulos ES6 requieren protocolo `http` o `https` y no se pueden ejecutar abriendo el archivo directamente como `file://`):
   - Con Python:
     ```bash
     python -m http.server 8000
     ```
   - Con Node.js (`http-server` o similar):
     ```bash
     npx http-server -p 8000
     ```
3. Abre en tu navegador:
   [http://localhost:8000](http://localhost:8000)

---

## ⚡ PWA y Modo Offline

- La aplicación instala un **Service Worker** (`sw.js`) que precachea todos los módulos Javascript, estilos CSS, tipografías y activos gráficos.
- Utiliza una estrategia **Network-First** para la navegación general, lo que asegura que si hay conexión se obtenga la última versión del código, y en su defecto recurra instantáneamente a la versión cacheada localmente.
- Los datos de usuario nunca se envían a servidores externos, garantizando privacidad absoluta (almacenamiento exclusivo en `localStorage` del dispositivo).

---

## 📄 Licencia

Este proyecto está bajo la Licencia MIT. Consulta el archivo `LICENSE` para más detalles.
