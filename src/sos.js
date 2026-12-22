"use strict";

import { el } from "./dom.js";
import { SoundFX, isSoundEnabled, initAudio } from "./audio.js";
import { attachModalKeyboard, prefersReducedMotion } from "./utils.js";
import { renderIcon } from "./icons.js";

let breathing = false;
let breathTimeline = null;
let breathInterval = null;
let activeTimers = [];
let noiseCtx = null, noiseNode = null, noiseGain = null, noiseOn = false;

/** Detiene la técnica en curso sin tocar el ruido marrón, que sirve de fondo. */
function clearTechniqueTimers() {
    activeTimers.forEach(clearInterval);
    activeTimers = [];
    stopPacer();
    stopBreathing();
}

/** Al salir de SOS se apaga todo. */
export function clearAllTimers() {
    clearTechniqueTimers();
    if (!noiseOn || !noiseGain || !noiseCtx) return;
    noiseOn = false;
    try {
        noiseGain.gain.cancelScheduledValues(noiseCtx.currentTime);
        noiseGain.gain.setValueAtTime(0, noiseCtx.currentTime);
        noiseCtx.suspend();
    } catch (e) {
        console.error("No se pudo suspender el ruido marrón:", e);
    }
    renderNoiseButton();
}

function renderNoiseButton() {
    const btn = document.getElementById("noiseToggle");
    if (!btn) return;
    btn.textContent = noiseOn ? "Apagar" : "Encender";
    btn.classList.toggle("is-on", noiseOn);
    btn.setAttribute("aria-pressed", String(noiseOn));
}

// --- Respiración cuadrada: el punto recorre un lado por fase (4 s cada uno) ---
const BOX_SECONDS = 4;
const BOX_PHASES = [
    { name: "Inhala", scale: 1.55 },
    { name: "Sostén", scale: 1.55 },
    { name: "Exhala", scale: 1 },
    { name: "Sostén", scale: 1 }
];

function stopBreathing() {
    if (!breathing) return;
    breathing = false;
    clearInterval(breathInterval);
    breathTimeline?.kill?.();
    breathTimeline = null;
    if (el.breathToggle) el.breathToggle.textContent = "Iniciar";
    if (el.breathPhase) el.breathPhase.textContent = "Listo";
    if (el.breathTimer) el.breathTimer.textContent = "0s";
    gsap.to(el.breathSquare, { scale: 1, duration: 0.5 });
    gsap.to("#breathDot", { left: "0%", top: "100%", duration: 0.5 });
}

function startBreathing() {
    breathing = true;
    el.breathToggle.textContent = "Detener";
    const cyclesEl = document.getElementById("breathCycles");
    if (cyclesEl) cyclesEl.textContent = "";
    const reduced = prefersReducedMotion();
    const corners = [{ left: "0%", top: "0%" }, { left: "100%", top: "0%" }, { left: "100%", top: "100%" }, { left: "0%", top: "100%" }];
    let elapsed = 0;

    const tick = () => {
        const phaseIdx = Math.floor(elapsed / BOX_SECONDS) % 4;
        const second = elapsed % BOX_SECONDS;
        el.breathTimer.textContent = `${BOX_SECONDS - second}s`;
        if (second === 0) {
            el.breathPhase.textContent = BOX_PHASES[phaseIdx].name;
            navigator.vibrate?.(30);
            const cycles = Math.floor(elapsed / (BOX_SECONDS * 4));
            if (cyclesEl && cycles > 0 && phaseIdx === 0) cyclesEl.textContent = `${cycles} ${cycles === 1 ? "vuelta" : "vueltas"}`;
            // Con movimiento reducido guían la palabra y la cuenta; nada se desplaza.
            if (!reduced) {
                breathTimeline = gsap.to("#breathDot", { ...corners[phaseIdx], duration: BOX_SECONDS, ease: "none" });
                gsap.to(el.breathSquare, { scale: BOX_PHASES[phaseIdx].scale, duration: BOX_SECONDS, ease: "sine.inOut" });
            }
        }
        elapsed++;
    };
    gsap.set("#breathDot", { left: "0%", top: "100%" });
    tick();
    breathInterval = setInterval(tick, 1000);
}

// --- Marcapasos del modal: un círculo que crece y se encoge con cada fase ---
let pacerInterval = null;
function stopPacer() {
    clearInterval(pacerInterval);
    pacerInterval = null;
    const circle = document.getElementById("sosPacerCircle");
    if (circle) {
        gsap.killTweensOf(circle);
        gsap.set(circle, { scale: 0.6 });
    }
    const pacer = document.getElementById("sosPacer");
    if (pacer) pacer.hidden = true;
}

/** phases: [{ label, seconds, scale }]. Repite la secuencia hasta stopPacer(). */
function startPacer(phases) {
    stopPacer();
    const label = document.getElementById("sosPacerLabel");
    const circle = document.getElementById("sosPacerCircle");
    document.getElementById("sosPacer").hidden = false;
    let idx = -1;
    let left = 0;
    const tick = () => {
        if (left <= 0) {
            idx = (idx + 1) % phases.length;
            left = phases[idx].seconds;
            label.textContent = phases[idx].label;
            navigator.vibrate?.(30);
            if (!prefersReducedMotion()) {
                gsap.to(circle, { scale: phases[idx].scale, duration: phases[idx].seconds, ease: "sine.inOut" });
            }
        }
        left--;
    };
    tick();
    pacerInterval = setInterval(tick, 1000);
}

export function initSosModule() {
    if (!el.tabSos) return;

    // Brown Noise Logic
    const noiseToggle = document.getElementById("noiseToggle");
    const noiseVol = document.getElementById("noiseVol");
    const noiseTargetVol = () => (Number(noiseVol?.value ?? 25) / 100) * 0.1;

    noiseVol?.addEventListener("input", () => {
        if (noiseOn && noiseGain && noiseCtx) {
            noiseGain.gain.setTargetAtTime(noiseTargetVol(), noiseCtx.currentTime, 0.1);
        }
    });

    noiseToggle?.addEventListener("click", async () => {
        initAudio();
        if (!noiseOn) {
            if (!noiseCtx) {
                noiseCtx = new (window.AudioContext || window.webkitAudioContext)();
                noiseGain = noiseCtx.createGain();
                noiseNode = createBrownNoise(noiseCtx);
                noiseNode.connect(noiseGain);
                noiseGain.connect(noiseCtx.destination);
            }
            noiseGain.gain.cancelScheduledValues(noiseCtx.currentTime);
            noiseGain.gain.setValueAtTime(0, noiseCtx.currentTime);
            noiseGain.gain.linearRampToValueAtTime(noiseTargetVol(), noiseCtx.currentTime + 1.5);
            noiseOn = true;
            renderNoiseButton();
        } else {
            noiseGain.gain.setValueAtTime(noiseGain.gain.value, noiseCtx.currentTime);
            noiseGain.gain.linearRampToValueAtTime(0, noiseCtx.currentTime + 0.8);
            setTimeout(() => { if (!noiseOn) noiseCtx.suspend(); }, 800);
            noiseOn = false;
            renderNoiseButton();
        }
    });

    el.breathToggle?.addEventListener("click", () => {
        if (breathing) stopBreathing(); else startBreathing();
    });

    let sosOpener = null;
    let lastCategory = 0;
    const trackTimer = (id) => { activeTimers.push(id); return id; };

    const closeOverlay = () => {
        clearTechniqueTimers();
        el.sosOverlay.hidden = true;
        el.sosNextBtn.onclick = null;
        el.sosNextBtn.disabled = false;
        sosOpener?.focus?.();
    };
    attachModalKeyboard(el.sosOverlay, closeOverlay);

    const resetOverlay = () => {
        clearTechniqueTimers();
        if (el.sosOverlay.hidden) sosOpener = document.activeElement;
        el.sosOverlay.hidden = false;
        
        el.sosIllustration.style.display = "none";
        el.sosCountdown.style.display = "none";
        el.sosNextBtn.style.display = "block";
        el.sosNextBtn.disabled = false;
        el.sosNextBtn.textContent = "Siguiente";
        el.sosNextBtn.onclick = null;
        el.sosProgressBar.style.width = "0%";

        // Hide all steps
        document.getElementById("sensoryStep").style.display = "none";
        document.getElementById("categoriesStep").style.display = "none";
        document.getElementById("heelStep").style.display = "none";
        document.getElementById("genericStep").style.display = "none";

        document.getElementById("closeSosOverlay")?.focus();
    };

    const finishSos = () => {
        resetOverlay();
        document.getElementById("genericStep").style.display = "block";
        document.getElementById("sosStepTitle").textContent = "Pausa completada";
        document.getElementById("sosStepHint").textContent = "Nota cómo estás ahora, sin exigirte sentirte distinto. Si la intensidad sigue alta, puedes repetir o elegir otra técnica.";
        el.sosProgressBar.style.width = "100%";
        el.sosNextBtn.style.display = "inline-flex";
        el.sosNextBtn.disabled = false;
        el.sosNextBtn.textContent = "Volver a SOS";
        el.sosNextBtn.onclick = closeOverlay;
        if (isSoundEnabled()) SoundFX.success();
    };

    // 5-4-3-2-1
    document.getElementById("sos54321Btn")?.addEventListener("click", () => {
        resetOverlay();
        el.sosModalTitle.textContent = "Técnica 5-4-3-2-1";
        document.getElementById("sensoryStep").style.display = "block";

        const steps = [
            { n: 5, title: "5 cosas que puedas ver", hint: "Observa tu alrededor e identifica 5 objetos reales en tu campo visual.", icon: renderIcon("eye", { size: 28 }) },
            { n: 4, title: "4 sensaciones táctiles", hint: "Toma contacto con 4 texturas físicas con tus manos o pies.", icon: renderIcon("hand", { size: 28 }) },
            { n: 3, title: "3 sonidos presentes", hint: "Escucha con atención e identifica 3 sonidos reales a la distancia o cercanos.", icon: renderIcon("ear", { size: 28 }) },
            { n: 2, title: "2 olores", hint: "Respira hondo e identifica 2 sensaciones olfativas en tu entorno.", icon: renderIcon("nose", { size: 28 }) },
            { n: 1, title: "1 sabor o sensación bucal", hint: "Lleva tu atención al interior de tu boca e identifica 1 sabor o sensación gustativa.", icon: renderIcon("taste", { size: 28 }) }
        ];

        let idx = 0;
        const loadStep = () => {
            const s = steps[idx];
            document.getElementById("sensoryTitle").textContent = s.title;
            document.getElementById("sensoryHint").textContent = s.hint;
            const area = document.getElementById("sensoryActionArea");
            area.innerHTML = "";
            area.style.setProperty("--n", s.n);
            // Si algo no se encuentra (p. ej. un olor), se puede seguir: no debe ser un examen.
            el.sosNextBtn.textContent = "Saltar";
            el.sosProgressBar.style.width = `${(idx / steps.length) * 100}%`;

            let checked = 0;
            for (let i = 0; i < s.n; i++) {
                const item = document.createElement("div");
                item.className = "sensory-item";
                item.setAttribute("role", "button");
                item.setAttribute("tabindex", "0");
                item.setAttribute("aria-label", `${s.title}: elemento ${i + 1}`);
                item.innerHTML = s.icon;
                
                const activateItem = () => {
                    if (item.classList.contains("checked")) return;
                    item.classList.add("checked");
                    checked++;
                    if (isSoundEnabled()) SoundFX.click();
                    if (checked >= s.n) el.sosNextBtn.textContent = "Siguiente";
                };

                item.onclick = activateItem;
                item.onkeydown = (e) => {
                    if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        activateItem();
                    }
                };
                area.appendChild(item);
            }
        };

        loadStep();
        el.sosNextBtn.onclick = () => {
            idx++;
            if (idx < steps.length) loadStep();
            else finishSos();
        };
    });

    // Categories
    document.getElementById("sosCategoriesBtn")?.addEventListener("click", () => {
        resetOverlay();
        el.sosModalTitle.textContent = "Categorías";
        document.getElementById("categoriesStep").style.display = "block";
        el.sosNextBtn.style.display = "none";

        const cats = [
            { name: "Frutas", items: ["Manzana", "Pera", "Mango", "Fresa", "Papaya"], deco: ["Perro", "Coche", "Lunes", "Mesa"] },
            { name: "Colores", items: ["Rojo", "Verde", "Azul", "Amarillo", "Morado"], deco: ["Silla", "Sal", "Gato", "Lluvia"] },
            { name: "Animales", items: ["Venado", "Colibrí", "Tortuga", "Zorro", "Ballena"], deco: ["Pan", "Libro", "Río", "Jueves"] },
            { name: "Cosas de cocina", items: ["Cuchara", "Olla", "Plato", "Sartén", "Taza"], deco: ["Nube", "Zapato", "León", "Verde"] },
            { name: "Cosas del bosque", items: ["Musgo", "Pino", "Hoja", "Raíz", "Hongo"], deco: ["Teclado", "Reloj", "Avión", "Jabón"] }
        ];
        // Repetir la técnica trae otra categoría.
        lastCategory = (lastCategory + 1 + Math.floor(Math.random() * (cats.length - 1))) % cats.length;
        const cat = cats[lastCategory];
        document.getElementById("categoriesTitle").textContent = cat.name;
        const container = document.getElementById("bubblesContainer");
        container.innerHTML = "";

        let found = 0;
        const allWords = [...cat.items, ...cat.deco].sort(() => Math.random() - 0.5);

        allWords.forEach(text => {
            const b = document.createElement("button");
            b.type = "button";
            b.className = "bubble";
            b.textContent = text;
            
            const activateBubble = () => {
                if (b.classList.contains("burst")) return;
                if (cat.items.includes(text)) {
                    b.classList.add("burst", "correct");
                    found++;
                    el.sosProgressBar.style.width = `${(found / cat.items.length) * 100}%`;
                    if (isSoundEnabled()) SoundFX.click();
                    if (found >= cat.items.length) trackTimer(setTimeout(finishSos, 350));
                } else {
                    if (!prefersReducedMotion()) gsap.fromTo(b, { x: 0 }, { x: 5, duration: 0.08, repeat: 3, yoyo: true, clearProps: "transform" });
                }
            };

            b.onclick = activateBubble;
            b.style.setProperty("--delay", `${(-Math.random() * 4).toFixed(2)}s`);
            container.appendChild(b);
        });
    });

    // Heels
    document.getElementById("sosHeelsBtn")?.addEventListener("click", () => {
        resetOverlay();
        el.sosModalTitle.textContent = "Anclaje de Talones";
        document.getElementById("heelStep").style.display = "block";
        el.sosNextBtn.textContent = "Terminar";
        el.sosNextBtn.onclick = finishSos;

        const HEEL_BEATS = 60;
        let beat = 0;
        const t = trackTimer(setInterval(() => {
            if (el.sosOverlay.hidden || document.getElementById("heelStep").style.display === "none") {
                clearInterval(t);
                return;
            }
            beat++;
            const isLeft = beat % 2 !== 0;
            document.getElementById("metronomeBeat").className = `metronome-feet ${isLeft ? "beat-left" : "beat-right"}`;
            document.getElementById("metronomeText").textContent = isLeft ? "Izquierdo" : "Derecho";
            navigator.vibrate?.(50);
            el.sosProgressBar.style.width = `${(beat / HEEL_BEATS) * 100}%`;
            if (beat >= HEEL_BEATS) finishSos();
        }, 1000));
    });

    // TIP / DBT Buttons
    const runTimerStep = (title, icon, hint, seconds, pacer = null) => {
        resetOverlay();
        el.sosModalTitle.textContent = title;
        document.getElementById("sosIcon").innerHTML = icon;
        document.getElementById("sosIllustration").style.display = "block";
        el.sosCountdown.style.display = "flex";
        document.getElementById("genericStep").style.display = "block";
        document.getElementById("sosStepTitle").textContent = title === "Respiración" ? "Sigue el círculo" : "Quédate con esto";
        document.getElementById("sosStepHint").textContent = hint;
        if (pacer) {
            document.getElementById("sosIllustration").style.display = "none";
            startPacer(pacer);
        }
        // Sin esto el botón decía "Siguiente" pero no hacía nada durante el temporizador.
        el.sosNextBtn.textContent = "Terminar";
        el.sosNextBtn.onclick = finishSos;

        let remaining = seconds;
        document.getElementById("sosCountdownValue").textContent = `${remaining}s`;
        el.sosProgressBar.style.width = "0%";

        const t = trackTimer(setInterval(() => {
            remaining--;
            document.getElementById("sosCountdownValue").textContent = `${remaining}s`;
            el.sosProgressBar.style.width = `${((seconds - remaining) / seconds) * 100}%`;
            if (remaining <= 0 || el.sosOverlay.hidden) {
                clearInterval(t);
                if (remaining <= 0) finishSos();
            }
        }, 1000));
    };

    document.getElementById("tipTempBtn")?.addEventListener("click", () => runTimerStep("Temperatura", renderIcon("thermometer", { size: 36 }), "Aplica frío moderado en rostro o manos.", 30));
    document.getElementById("tipExerciseBtn")?.addEventListener("click", () => runTimerStep("Intensidad", renderIcon("activity", { size: 36 }), "Realiza 60 segundos de movimiento activo o estiramiento.", 60));
    document.getElementById("tipBreathBtn")?.addEventListener("click", () => runTimerStep("Respiración", renderIcon("wind", { size: 36 }), "Deja que la exhalación sea más larga que la inhalación.", 60, [
        { label: "Inhala", seconds: 4, scale: 1 },
        { label: "Exhala", seconds: 6, scale: 0.6 }
    ]));

    // Mental Loop Interventions
    document.getElementById("actSosBtn")?.addEventListener("click", () =>
        runTimerStep("Tomar Distancia (ACT)", renderIcon("leaf", { size: 36 }), "Observa este pensamiento como un evento mental pasajero. No intentes retenerlo ni discutir con él.", 60)
    );
    document.getElementById("dbtSosBtn")?.addEventListener("click", () =>
        runTimerStep("Cambio de Estado (DBT)", renderIcon("activity", { size: 36 }), "Enfoca tu atención en una sensación física presente o en la respiración.", 90)
    );

    document.getElementById("tipRelaxBtn")?.addEventListener("click", () => {
        resetOverlay();
        el.sosModalTitle.textContent = "Relajación muscular";
        const TENSE = 5, RELEASE = 10;
        const steps = [
            { title: "Manos", text: "Cierra los puños con fuerza, sin que duela." },
            { title: "Hombros", text: "Súbelos hacia las orejas." },
            { title: "Cara", text: "Frunce frente, ojos y nariz." },
            { title: "Abdomen", text: "Apriétalo como si fueras a cargar algo." },
            { title: "Pies", text: "Encoge los dedos contra el suelo." }
        ];
        document.getElementById("genericStep").style.display = "block";
        let idx = -1;
        let left = 0;
        const next = () => {
            idx++;
            if (idx >= steps.length) { finishSos(); return; }
            left = TENSE + RELEASE;
            document.getElementById("sosStepTitle").textContent = steps[idx].title;
            document.getElementById("sosStepHint").textContent = steps[idx].text;
            el.sosProgressBar.style.width = `${(idx / steps.length) * 100}%`;
            startPacer([
                { label: "Tensa", seconds: TENSE, scale: 1 },
                { label: "Suelta despacio", seconds: RELEASE, scale: 0.6 }
            ]);
        };
        next();
        trackTimer(setInterval(() => {
            left--;
            if (left <= 0) next();
        }, 1000));
        el.sosNextBtn.onclick = next;
    });

    document.getElementById("closeSosOverlay")?.addEventListener("click", closeOverlay);
}

function createBrownNoise(ctx) {
    const bufferSize = 10 * ctx.sampleRate; // 10 seconds of noise
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const output = buffer.getChannelData(0);
    let lastOut = 0.0;
    for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        lastOut = (lastOut + 0.02 * white) / 1.02;
        output[i] = lastOut * 3.5;
    }
    const node = ctx.createBufferSource();
    node.buffer = buffer;
    node.loop = true;
    node.start();
    return node;
}
