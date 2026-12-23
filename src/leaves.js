"use strict";

import { escapeHTML, LS, safeJSONParse, toast, prefersReducedMotion } from "./utils.js";
import { SoundFX, isSoundEnabled } from "./audio.js";
import { CompassAvatar } from "./avatar.js";
import { renderLeafSprite, renderBranchSprite } from "./art.js";
import { prefillAction } from "./ui_path.js";
import { renderIcon } from "./icons.js";

// Ramas fijas del arroyo, cada una con la franja vertical (% de alto) que
// alcanza a tocar desde su borde. Sirven para el detalle clásico del
// ejercicio: a veces un pensamiento se queda un momento enganchado en una
// rama antes de soltarse solo y seguir flotando; no se fuerza a que avance.
const STREAM_BRANCHES = [
  { xPercent: 22, side: "top", reachMax: 34 },
  { xPercent: 52, side: "bottom", reachMin: 52 },
  { xPercent: 80, side: "top", reachMax: 30 }
];

function renderStreamBranches(streamEl) {
  if (!streamEl || streamEl.querySelector(".stream-branch")) return;
  STREAM_BRANCHES.forEach(b => {
    const branch = document.createElement("div");
    branch.className = `stream-branch stream-branch-${b.side}`;
    branch.style.left = `${b.xPercent}%`;
    branch.innerHTML = renderBranchSprite();
    branch.setAttribute("aria-hidden", "true");
    streamEl.appendChild(branch);
  });
}

export function initLeavesModule() {
  const guideBtn = document.getElementById("toggleLeavesGuide");
  const guidePanel = document.getElementById("leavesGuidePanel");
  const leafInput = document.getElementById("leafInput");
  const addLeafBtn = document.getElementById("addLeafBtn");

  renderStreamBranches(document.getElementById("streamCanvas"));
  initWaterCanvas();

  // Toggle Clinical Guide
  guideBtn?.addEventListener("click", () => {
    const isHidden = guidePanel.style.display === "none" || !guidePanel.style.display;
    guidePanel.style.display = isHidden ? "block" : "none";
    guideBtn.setAttribute("aria-expanded", String(isHidden));
  });

  // Launch leaf on Enter or Button click
  leafInput?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleLaunchLeaf();
    }
  });

  addLeafBtn?.addEventListener("click", () => {
    handleLaunchLeaf();
  });

  initStreamControls();
  initLeafChips();
  initGroundingFields();
}

function handleLaunchLeaf() {
  const leafInput = document.getElementById("leafInput");
  const text = (leafInput?.value || "").trim();
  if (!text) {
    toast("Escribe un pensamiento para ponerlo en la hoja");
    leafInput?.focus();
    return;
  }

  // Limitar hojas manuales: si ya hay el máximo visible, no permitir más
  const container = document.getElementById("leavesContainer");
  if (container && container.childElementCount >= MAX_LEAVES_ON_STREAM) {
    toast("El arroyo está lleno. Mira pasar estas hojas primero.");
    return;
  }

  launchLeaf(text);
  if (leafInput) leafInput.value = "";
}

// Un pensamiento que se va para siempre en su primera pasada no se parece al
// ejercicio real. En la versión clínica el pensamiento pegajoso regresa, y el
// trabajo consiste justo en volver a ponerlo sobre otra hoja sin discutir con
// él. Estas cifras modelan ese regreso: la probabilidad cae con cada vuelta,
// porque el pensamiento se va soltando, no porque lo hayamos expulsado.
const RETURN_CHANCE = [0.7, 0.45, 0.25];
const RETURN_DELAY_MS = [3500, 11000];
const MAX_LEAVES_ON_STREAM = 12;

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const randBetween = (min, max) => min + Math.random() * (max - min);

// Curvas de avance distintas para cada tramo: mezclarlas evita que el ojo
// reconozca el mismo "empujón" repetido en todas las hojas.
const DRIFT_EASES = ["sine.inOut", "sine.out", "power1.inOut", "power1.out", "none"];

// Estado de la sesión: hojas en movimiento, regresos en espera y corriente.
const activeLeaves = new Map(); // elemento -> { pause, resume, setSpeed, kill }
const pendingReturns = new Set();
let slowCurrent = false;
let streamPaused = false;
let launched = 0;
let returned = 0;
let lastLaneTop = false;

const COMMON_THOUGHTS = ["No soy suficiente", "Algo va a salir mal", "Debería haberlo hecho mejor", "¿Qué van a pensar de mí?"];

function initLeafChips() {
  const wrap = document.getElementById("leafChips");
  if (!wrap) return;
  COMMON_THOUGHTS.forEach(text => {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "chip";
    chip.textContent = text;
    chip.addEventListener("click", () => {
      const container = document.getElementById("leavesContainer");
      if (container && container.childElementCount >= MAX_LEAVES_ON_STREAM) {
        toast("El arroyo está lleno. Mira pasar estas hojas primero.");
        return;
      }
      launchLeaf(text);
    });
    wrap.appendChild(chip);
  });
}

let streamAudioCtx = null;
let streamAudioGain = null;
let streamAudioOn = false;

function stopStreamAudio() {
  if (!streamAudioOn) return;
  streamAudioOn = false;
  const btn = document.getElementById("streamAudioBtn");
  if (btn) btn.setAttribute("aria-pressed", "false");
  if (streamAudioGain && streamAudioCtx) {
    try {
      const now = streamAudioCtx.currentTime;
      streamAudioGain.gain.cancelScheduledValues(now);
      streamAudioGain.gain.setTargetAtTime(0, now, 0.25);
      setTimeout(() => {
        if (!streamAudioOn && streamAudioCtx?.state === "running") {
          streamAudioCtx.suspend().catch(() => {});
        }
      }, 600);
    } catch { /* ignore */ }
  }
}

function startStreamAudio() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) {
    toast("Tu navegador no soporta audio ambiental");
    return false;
  }
  if (!streamAudioCtx) {
    streamAudioCtx = new Ctx();
    const len = streamAudioCtx.sampleRate * 3;
    const buffer = streamAudioCtx.createBuffer(1, len, streamAudioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + 0.04 * white) / 1.04;
      lastOut = data[i];
      data[i] *= 2.2;
    }

    const src = streamAudioCtx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const filter = streamAudioCtx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 520;
    filter.Q.value = 0.7;

    const lfo = streamAudioCtx.createOscillator();
    const lfoGain = streamAudioCtx.createGain();
    lfo.type = "sine";
    lfo.frequency.value = 0.14;
    lfoGain.gain.value = 180;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start();

    streamAudioGain = streamAudioCtx.createGain();
    streamAudioGain.gain.value = 0;

    src.connect(filter);
    filter.connect(streamAudioGain);
    streamAudioGain.connect(streamAudioCtx.destination);
    src.start();
  }

  streamAudioCtx.resume().catch(() => {});
  const now = streamAudioCtx.currentTime;
  streamAudioGain.gain.cancelScheduledValues(now);
  streamAudioGain.gain.setTargetAtTime(0.06, now, 0.45);
  streamAudioOn = true;
  return true;
}

function initStreamControls() {
  const audioBtn = document.getElementById("streamAudioBtn");
  audioBtn?.addEventListener("click", () => {
    if (streamAudioOn) {
      stopStreamAudio();
    } else if (startStreamAudio()) {
      audioBtn.setAttribute("aria-pressed", "true");
    }
  });

  const speedBtn = document.getElementById("streamSpeedBtn");
  speedBtn?.addEventListener("click", () => {
    slowCurrent = !slowCurrent;
    speedBtn.setAttribute("aria-pressed", String(slowCurrent));
    activeLeaves.forEach(leaf => leaf.setSpeed(slowCurrent ? 0.55 : 1));
  });
  document.getElementById("streamClearBtn")?.addEventListener("click", clearStream);

  // Fuera de la vista el arroyo se detiene: al volver, las hojas siguen donde estaban.
  const stream = document.getElementById("streamCanvas");
  if (stream && typeof IntersectionObserver !== "undefined") {
    new IntersectionObserver(([entry]) => {
      streamPaused = !entry.isIntersecting;
      activeLeaves.forEach(leaf => streamPaused ? leaf.pause() : leaf.resume());
      if (streamPaused) stopStreamAudio();
    }).observe(stream);
  }

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stopStreamAudio();
  });
}

function clearStream() {
  pendingReturns.forEach(clearTimeout);
  pendingReturns.clear();
  activeLeaves.forEach((leaf, el) => {
    leaf.kill();
    gsap.to(el, { opacity: 0, duration: prefersReducedMotion() ? 0 : 0.5, onComplete: () => el.remove() });
  });
  activeLeaves.clear();
  updateLeafCount();
}

function updateLeafCount() {
  const label = document.getElementById("leafCount");
  const clearBtn = document.getElementById("streamClearBtn");
  if (clearBtn) clearBtn.disabled = activeLeaves.size === 0 && pendingReturns.size === 0;
  if (!label) return;
  if (launched === 0) { label.textContent = "Ninguna hoja en el agua."; return; }
  const back = returned === 0 ? "" : ` · ${returned} ${returned === 1 ? "volvió" : "volvieron"}`;
  label.textContent = `${launched} ${launched === 1 ? "pensamiento soltado" : "pensamientos soltados"}${back}`;
}

function scheduleReturn(text, returnCount) {
  const chance = RETURN_CHANCE[returnCount];
  if (chance === undefined || Math.random() >= chance) return;

  const id = setTimeout(() => {
    pendingReturns.delete(id);
    updateLeafCount();
    const container = document.getElementById("leavesContainer");
    // Si la pestaña Hojas no está a la vista, el regreso se descarta: animar
    // sobre un contenedor de 0x0 produce trayectorias absurdas y hojas
    // acumuladas que el usuario nunca llega a ver.
    if (!container || !container.offsetParent) return;
    if (container.childElementCount >= MAX_LEAVES_ON_STREAM) return;
    launchLeaf(text, { returnCount: returnCount + 1 });
  }, randBetween(RETURN_DELAY_MS[0], RETURN_DELAY_MS[1]));
  pendingReturns.add(id);
  updateLeafCount();
}

// El recorrido se arma como una serie de puntos sueltos, no como una recta
// con tres paradas fijas: cada tramo termina donde le toca al azar, la hoja
// se desplaza de carril mientras avanza y arrastra con una resistencia
// propia. Dos hojas nunca describen la misma línea sobre el agua.
function buildDriftPath(yStart, lane) {
  const legs = 4 + Math.floor(Math.random() * 3); // 4 a 6 tramos
  const cuts = [];
  for (let i = 1; i < legs; i++) {
    cuts.push(clamp(i / legs + randBetween(-0.45, 0.45) / legs, 0.06, 0.94));
  }
  cuts.sort((a, b) => a - b);
  cuts.push(1);

  let y = yStart;
  return cuts.map(progress => {
    y = clamp(y + randBetween(-9, 9), lane.min, lane.max);
    return {
      progress,
      y,
      rotation: randBetween(-10, 10),
      drag: randBetween(0.55, 1.6),
      ease: DRIFT_EASES[Math.floor(Math.random() * DRIFT_EASES.length)]
    };
  });
}

function yAtProgress(points, target, yStart) {
  let prevProgress = 0;
  let prevY = yStart;
  for (const point of points) {
    if (point.progress >= target) {
      const span = point.progress - prevProgress;
      const t = span > 0 ? (target - prevProgress) / span : 0;
      return prevY + (point.y - prevY) * t;
    }
    prevProgress = point.progress;
    prevY = point.y;
  }
  return prevY;
}

function insertCatchPoint(points, catchProgress, yStart) {
  const point = {
    progress: catchProgress,
    y: yAtProgress(points, catchProgress, yStart),
    rotation: randBetween(-8, 8),
    drag: randBetween(0.8, 1.2),
    ease: "sine.inOut",
    catch: true
  };
  const idx = points.findIndex(p => p.progress > catchProgress);
  if (idx === -1) points.push(point); else points.splice(idx, 0, point);
  return points;
}

// Un remolino: la hoja retrocede un poco antes de que la corriente vuelva a
// llevársela. No le pasa a todas, y ahí está la gracia.
function addEddy(points, lane) {
  const spots = points
    .map((p, i) => (i > 0 && i < points.length - 1 && !p.catch ? i : -1))
    .filter(i => i !== -1);
  if (spots.length === 0) return points;

  const i = spots[Math.floor(Math.random() * spots.length)];
  const anchor = points[i];
  points.splice(i + 1, 0, {
    progress: Math.max(0.04, anchor.progress - randBetween(0.03, 0.07)),
    y: clamp(anchor.y + randBetween(-5, 5), lane.min, lane.max),
    rotation: -anchor.rotation * 0.6,
    drag: randBetween(1.4, 2.2),
    ease: "sine.inOut"
  });
  return points;
}

// Franja (% de alto) por la que puede ir una hoja sin subirse a las orillas.
// Cuenta su alto y lo que crece al inclinarse.
const BANK_PX = 20;
function laneFor(leafEl, streamHeight) {
  const tilt = leafEl.offsetWidth * 0.08;
  const min = ((BANK_PX + tilt) / streamHeight) * 100;
  const max = ((streamHeight - BANK_PX - tilt - leafEl.offsetHeight) / streamHeight) * 100;
  return { min, max: Math.max(min, max) };
}

/** Hoja quieta (movimiento reducido): de los lugares posibles, el que menos tapa a las demás. */
function placeStill(leafEl, container, lane) {
  const w = leafEl.offsetWidth;
  const h = leafEl.offsetHeight;
  const others = [...container.children].filter(el => el !== leafEl)
    .map(el => ({ x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight }));
  const right = Math.max(4, container.offsetWidth - w - 4);
  const spots = [];
  for (let row = 0; row <= 6; row++) {
    const y = ((lane.min + (lane.max - lane.min) * row / 6) / 100) * container.offsetHeight;
    [4, (4 + right) / 2, right].forEach(x => spots.push({ x, y, order: Math.random() }));
  }
  const covered = ({ x, y }) => others.reduce((sum, o) => sum
    + Math.max(0, Math.min(x + w, o.x + o.w) - Math.max(x, o.x))
    * Math.max(0, Math.min(y + h, o.y + o.h) - Math.max(y, o.y)), 0);
  const [best] = spots.sort((a, b) => covered(a) - covered(b) || a.order - b.order);
  leafEl.style.left = `${best.x}px`;
  leafEl.style.top = `${best.y}px`;
}

/** ¿El arroyo está a la vista? Si no, la Brújula no comenta: interrumpiría otra tarea. */
function isStreamInView() {
  return !streamPaused && Boolean(document.getElementById("streamCanvas")?.offsetParent);
}

function launchLeaf(text, options = {}) {
  const container = document.getElementById("leavesContainer");
  if (!container) return;

  const returnCount = options.returnCount || 0;
  const isReturn = returnCount > 0;

  const safeText = escapeHTML(text);
  // Carril opuesto al de la hoja anterior: soltar dos seguidas no las encima.
  lastLaneTop = !lastLaneTop;
  const leafEl = document.createElement("div");
  leafEl.className = isReturn ? "leaf-item leaf-item-return" : "leaf-item";
  // La hoja crece con el pensamiento, dentro de lo que cabe en un teléfono.
  const isLong = text.length > 60;
  if (isLong) leafEl.classList.add("leaf-item-long");
  leafEl.style.width = `${clamp(108 + text.length * 2.4, 130, Math.min(isLong ? 270 : 230, container.offsetWidth * 0.82 || 230))}px`;
  leafEl.innerHTML = `<span class="leaf-art" aria-hidden="true">${renderLeafSprite(isReturn)}</span><span class="leaf-text">${safeText}</span>`;
  container.appendChild(leafEl);

  const lane = laneFor(leafEl, container.offsetHeight || 280);
  const yPos = lastLaneTop ? randBetween(lane.min, lane.min + (lane.max - lane.min) * 0.25) : randBetween(lane.min + (lane.max - lane.min) * 0.75, lane.max);
  leafEl.style.top = `${yPos}%`;
  if (isReturn) returned++;
  else {
    launched++;
    // En teléfono los ejemplos quedan lejos del agua: traerla a la vista.
    document.getElementById("streamCanvas")?.scrollIntoView({ block: "nearest", behavior: prefersReducedMotion() ? "auto" : "smooth" });
  }

  // La hoja que regresa llega sola, sin que nadie pulse nada: un clic ahí
  // sonaría a error del sistema y no a pensamiento que vuelve.
  if (isSoundEnabled() && !isReturn) SoundFX.click();

  const cWidth = container.offsetWidth || window.innerWidth || 600;
  const cHeight = container.offsetHeight || 250;
  // Entra asomándose por la orilla: se ve desde el primer instante.
  const leafWidth = leafEl.offsetWidth || 180;
  const startX = -leafWidth * 0.55;
  const targetX = cWidth + leafWidth * 0.4;
  const trackLength = targetX - startX;
  const totalDuration = randBetween(14, 22);
  const startRotation = randBetween(-9, 9);

  const xAt = (progress) => startX + trackLength * progress;
  // `top` ya fija el carril inicial en %, así que la deriva vertical se anima
  // como desplazamiento en píxeles respecto de ese carril.
  const yAt = (yPercent) => ((yPercent - yPos) / 100) * cHeight;

  // Convierte un punto visual del arroyo (0-100% del ancho) en la coordenada
  // `x` con la que el centro de la hoja queda bajo ese punto.
  const xForPercent = (percent) => (percent / 100) * cWidth - leafWidth / 2;

  const finish = () => {
    activeLeaves.delete(leafEl);
    gsap.killTweensOf(leafEl);
    leafEl.remove();
    updateLeafCount();
    scheduleReturn(text, returnCount);
  };

  // Con movimiento reducido la hoja no viaja: aparece, se queda y se desvanece.
  if (prefersReducedMotion()) {
    placeStill(leafEl, container, lane);
    const id = setTimeout(finish, 9000);
    activeLeaves.set(leafEl, { pause() {}, resume() {}, setSpeed() {}, kill: () => clearTimeout(id) });
    updateLeafCount();
    return;
  }

  let points = buildDriftPath(yPos, lane);

  // Solo puede engancharse en una rama cuya franja vertical coincide con la
  // altura a la que la hoja pasa por debajo de ella, no con la altura en la
  // que empezó: ahora la hoja cambia de carril durante el recorrido. No
  // siempre hay una rama a esa altura, así que no todas las hojas se
  // detienen — igual que no todos los pensamientos se "atoran".
  const candidateBranches = STREAM_BRANCHES.filter(b => {
    const progress = (xForPercent(b.xPercent) - startX) / trackLength;
    if (progress <= 0.05 || progress >= 0.95) return false;
    const yThere = yAtProgress(points, progress, yPos);
    return b.side === "top" ? yThere <= b.reachMax : yThere >= b.reachMin;
  });
  const branch = candidateBranches.length > 0 && Math.random() < 0.45
    ? candidateBranches[Math.floor(Math.random() * candidateBranches.length)]
    : null;

  if (branch) {
    points = insertCatchPoint(points, (xForPercent(branch.xPercent) - startX) / trackLength, yPos);
  }
  if (Math.random() < 0.35) {
    points = addEddy(points, lane);
  }

  // Cada tramo dura según lo que recorre y la resistencia que le tocó; el
  // total se normaliza para que la hoja cruce en el tiempo previsto aunque
  // haya dado un rodeo.
  let prevProgress = 0;
  const weights = points.map(p => {
    const w = Math.max(0.02, Math.abs(p.progress - prevProgress)) * p.drag;
    prevProgress = p.progress;
    return w;
  });
  const totalWeight = weights.reduce((a, b) => a + b, 0);
  const durations = weights.map(w => totalDuration * (w / totalWeight));
  const pauseDuration = branch ? randBetween(1.6, 3.8) : 0;

  const bobAmplitude = randBetween(6, 14); // % de la altura de la propia hoja
  const bobDuration = randBetween(1.4, 2.6);

  gsap.set(leafEl, {
    x: startX,
    y: 0,
    yPercent: -bobAmplitude / 2,
    rotation: startRotation,
    scale: randBetween(0.94, 1.04)
  });
  gsap.fromTo(leafEl, { opacity: 0 }, { opacity: 1, duration: 0.6, ease: "power1.out" });

  // Cabeceo vertical corto e independiente del avance: se anima en
  // `yPercent` para no pelearse con la deriva de carril, que usa `y`.
  const bob = gsap.to(leafEl, {
    yPercent: bobAmplitude / 2,
    duration: bobDuration,
    ease: "sine.inOut",
    repeat: -1,
    yoyo: true
  });

  const tl = gsap.timeline({ onComplete: finish });
  points.forEach((point, i) => {
    tl.to(leafEl, {
      x: xAt(point.progress),
      y: yAt(point.y),
      rotation: point.rotation,
      duration: durations[i],
      // La entrada arranca con impulso para que soltar la hoja se sienta inmediato.
      ease: i === 0 ? "sine.out" : point.ease
    });
    if (point.catch) {
      // Forcejeo leve sin avanzar: la corriente empuja la hoja contra la
      // rama un momento antes de que se suelte sola.
      tl.to(leafEl, {
        rotation: `+=${randBetween(4, 8)}`,
        duration: pauseDuration / 2,
        ease: "sine.inOut",
        yoyo: true,
        repeat: 1
      });
    }
  });
  if (typeof tl.timeScale === "function") {
    tl.timeScale(slowCurrent ? 0.55 : 1);
    if (streamPaused) { tl.pause(); bob.pause(); }
    activeLeaves.set(leafEl, {
      pause: () => { tl.pause(); bob.pause(); },
      resume: () => { tl.resume(); bob.resume(); },
      setSpeed: (rate) => tl.timeScale(rate),
      kill: () => { tl.kill(); bob.kill(); }
    });
  }
  updateLeafCount();

  // El avatar no comenta cada regreso: si hablara siempre, la práctica se
  // volvería una conversación y no una observación.
  if (!isReturn || Math.random() < 0.5) {
    const quote = pickQuote(isReturn ? returnQuotes : launchQuotes);
    setTimeout(() => {
      const isWriting = document.activeElement?.id.startsWith("hojas-");
      if (isStreamInView() && !isWriting) CompassAvatar.speak(quote, "neutral");
    }, isReturn ? 600 : 1000);
  }
}

// Frases de aliento del avatar al lanzar una hoja.
const launchQuotes = [
  "Mira cómo la corriente se lleva el pensamiento sin luchar con él.",
  "El pensamiento sigue de largo. Tú sigues en la orilla.",
  "No es necesario retenerlo ni empujarlo; solo déjalo flotar."
];

// Cuando el pensamiento vuelve no hay nada que reparar: en el ejercicio
// original volver forma parte del guion, no es una falla de la práctica.
const returnQuotes = [
  "Volvió. Ponlo otra vez sobre una hoja; ese es todo el trabajo.",
  "Los pensamientos pegajosos regresan. Notarlo ya es desengancharse.",
  "Otra vez el mismo. No lo discutas: obsérvalo pasar de nuevo.",
  "Que vuelva no significa que hayas fallado. Vuelve a soltarlo."
];

// Se evita repetir la misma frase dos veces seguidas dentro de un mismo grupo
// para que el avatar no suene como un pensamiento en bucle, justo lo
// contrario de lo que busca este ejercicio.
const lastQuoteIndex = new Map();

function pickQuote(pool) {
  if (pool.length <= 1) return pool[0];
  const last = lastQuoteIndex.get(pool);
  // Se sortea entre las demás: nunca toca la última y no hace falta repetir el sorteo.
  const index = last === undefined
    ? Math.floor(Math.random() * pool.length)
    : (last + 1 + Math.floor(Math.random() * (pool.length - 1))) % pool.length;
  lastQuoteIndex.set(pool, index);
  return pool[index];
}

const GROUNDING_FIELDS = ["contexto", "aprendizaje", "accion"];
const groundingInput = (field) => document.getElementById(`hojas-${field}`);

function initGroundingFields() {
  const saved = safeJSONParse(localStorage.getItem(LS.leavesGrounding), {});

  GROUNDING_FIELDS.forEach(field => {
    const inputEl = groundingInput(field);
    if (!inputEl) return;
    if (saved[field]) inputEl.value = saved[field];
    inputEl.addEventListener("input", () => {
      saved[field] = inputEl.value;
      localStorage.setItem(LS.leavesGrounding, JSON.stringify(saved));
    });
  });

  document.getElementById("leavesSaveBtn")?.addEventListener("click", () => {
    const entry = { id: Date.now(), date: new Date().toISOString() };
    GROUNDING_FIELDS.forEach(f => { entry[f] = groundingInput(f).value.trim(); });
    if (!GROUNDING_FIELDS.some(f => entry[f])) {
      toast("Escribe al menos una respuesta");
      groundingInput("contexto").focus();
      return;
    }
    saveReflections([...readReflections(), entry]);
    GROUNDING_FIELDS.forEach(f => { groundingInput(f).value = ""; delete saved[f]; });
    localStorage.removeItem(LS.leavesGrounding);
    toast("Reflexión guardada");
    if (isSoundEnabled()) SoundFX.approval();
  });

  document.getElementById("leavesToPathBtn")?.addEventListener("click", () => {
    const text = groundingInput("accion").value.trim();
    if (!text) {
      toast("Escribe primero qué puedes hacer");
      groundingInput("accion").focus();
      return;
    }
    prefillAction(text);
  });

  renderReflections();
}

function readReflections() {
  return safeJSONParse(localStorage.getItem(LS.leavesLog), []);
}

function saveReflections(list) {
  localStorage.setItem(LS.leavesLog, JSON.stringify(list));
  renderReflections();
}

function renderReflections() {
  const details = document.getElementById("leavesLogDetails");
  const listEl = document.getElementById("leavesLogList");
  if (!details || !listEl) return;
  const entries = readReflections();
  details.hidden = entries.length === 0;
  document.getElementById("leavesLogSummary").textContent = `Reflexiones guardadas (${entries.length})`;
  listEl.innerHTML = "";
  [...entries].reverse().forEach(entry => {
    const li = document.createElement("li");
    li.className = "action-item";
    const date = new Date(entry.date).toLocaleDateString("es-MX", { day: "2-digit", month: "short" });
    const line = (label, text) => text ? `<br>${label}: ${escapeHTML(text)}` : "";
    li.innerHTML = `
      <div class="path-item-body">
        <strong>${escapeHTML(date)}</strong>
        <p class="hint">${[line("Situación", entry.contexto), line("Noté", entry.aprendizaje), line("Puedo", entry.accion)].join("").replace("<br>", "")}</p>
      </div>
      <button class="mini-btn" type="button" title="Eliminar reflexión" aria-label="Eliminar reflexión">${renderIcon("trash", { size: 14 })}</button>`;
    li.querySelector("button").addEventListener("click", () => {
      saveReflections(entries.filter(e => e.id !== entry.id));
      toast("Reflexión eliminada", { actionLabel: "Deshacer", onAction: () => saveReflections(entries) });
    });
    listEl.appendChild(li);
  });
}

// Dibuja el agua del arroyo con capas de ondas y destellos generados al azar
// en cada carga, para que nunca se vea como un patrón repetitivo estático.
function initWaterCanvas() {
  const canvas = document.getElementById("streamWaterCanvas");
  const container = document.getElementById("streamCanvas");
  if (!canvas || !container) return;

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const prefersReducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  let width = 0, height = 0, rafId = null, startTime = null;

  const rand = (min, max) => min + Math.random() * (max - min);

  // Cada capa de onda tiene su propia amplitud, frecuencia y velocidad: al combinarlas se rompe cualquier apariencia de repetición.
  const waveLayers = Array.from({ length: 4 }, (_, i) => ({
    amplitude: rand(9, 22),
    frequency: rand(0.006, 0.018),
    speed: -rand(0.35, 0.8), // negativo: la onda avanza a favor de las hojas
    phase: rand(0, Math.PI * 2),
    baseY: 0.22 + i * 0.2 + rand(-0.05, 0.05),
    hue: ["#7dd3fc", "#38bdf8", "#bae6fd", "#e0f2fe"][i % 4],
    alpha: rand(0.16, 0.28)
  }));

  // Manchas de luz tipo cáustica (como sol reflejado en el agua): cada una
  // deriva lentamente y respira en tamaño/opacidad con su propio ritmo.
  const caustics = Array.from({ length: 7 }, () => ({
    x: Math.random(),
    y: rand(0.1, 0.9),
    radius: rand(30, 70),
    phase: rand(0, Math.PI * 2),
    pulseSpeed: rand(0.3, 0.7),
    driftX: rand(0.008, 0.022),
    driftY: rand(-0.004, 0.004)
  }));

  // Destellos de luz pequeños y brillantes flotando sobre el agua, cada uno
  // con su propio tamaño, fase de parpadeo y deriva horizontal.
  const sparkles = Array.from({ length: 26 }, () => ({
    x: Math.random(),
    y: rand(0.08, 0.92),
    size: rand(1.2, 3.2),
    phase: rand(0, Math.PI * 2),
    blinkSpeed: rand(0.6, 1.8),
    drift: rand(0.012, 0.03)
  }));

  // Hilos de corriente: trazos finos que viajan con el agua y dan dirección.
  const streaks = Array.from({ length: 9 }, () => ({
    x: Math.random(),
    y: rand(0.1, 0.92),
    length: rand(40, 110),
    speed: rand(0.03, 0.07),
    phase: rand(0, Math.PI * 2)
  }));

  function resize() {
    const rect = container.getBoundingClientRect();
    width = rect.width;
    height = rect.height;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function hexToRgb(hex) {
    const n = parseInt(hex.slice(1), 16);
    return `${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}`;
  }
  waveLayers.forEach(l => { l.rgb = hexToRgb(l.hue); });

  function drawFrame(t) {
    ctx.clearRect(0, 0, width, height);

    // Ondas: bandas translúcidas superpuestas que fluyen a distinta
    // velocidad, creando profundidad en vez de un patrón plano.
    waveLayers.forEach(layer => {
      ctx.beginPath();
      ctx.moveTo(0, height);
      const step = Math.max(6, width / 60);
      for (let x = 0; x <= width + step; x += step) {
        const y = height * layer.baseY +
          Math.sin(x * layer.frequency + layer.phase + t * layer.speed) * layer.amplitude;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(width, height);
      ctx.closePath();
      ctx.fillStyle = `rgba(${layer.rgb}, ${layer.alpha.toFixed(3)})`;
      ctx.fill();
    });

    // Cáusticas: manchas de luz suaves que laten y derivan, como el
    // reflejo del sol atravesando la superficie del agua.
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    caustics.forEach(c => {
      const pulse = (Math.sin(t * c.pulseSpeed + c.phase) + 1) / 2;
      const cx = ((c.x + t * c.driftX) % 1.15 + 1.15) % 1.15 * width - width * 0.075;
      const cy = ((c.y + t * c.driftY) % 1.15 + 1.15) % 1.15 * height - height * 0.075;
      const r = c.radius * (0.75 + pulse * 0.5);
      const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      grad.addColorStop(0, `rgba(255, 255, 255, ${(0.16 + pulse * 0.14).toFixed(3)})`);
      grad.addColorStop(0.6, `rgba(224, 242, 254, ${(0.08 + pulse * 0.06).toFixed(3)})`);
      grad.addColorStop(1, "rgba(224, 242, 254, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();

    ctx.lineCap = "round";
    ctx.lineWidth = 1.5;
    streaks.forEach(s => {
      const x = ((s.x + t * s.speed) % 1.3) * width - width * 0.15;
      const y = s.y * height + Math.sin(t * 0.6 + s.phase) * 4;
      ctx.strokeStyle = `rgba(255, 255, 255, ${(0.18 + Math.sin(t * 0.5 + s.phase) * 0.1).toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + s.length / 2, y + Math.sin(t + s.phase) * 5, x + s.length, y);
      ctx.stroke();
    });

    // Destellos: puntos de brillo pequeños con parpadeo propio.
    sparkles.forEach(s => {
      const twinkle = 0.2 + (Math.sin(t * s.blinkSpeed + s.phase) + 1) / 2 * 0.65;
      const x = ((s.x + t * s.drift) % 1.04) * width;
      ctx.beginPath();
      ctx.arc(x, s.y * height, s.size, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255, 255, 255, ${twinkle.toFixed(3)})`;
      ctx.fill();
    });
  }

  function animate(timestamp) {
    if (startTime === null) startTime = timestamp;
    drawFrame((timestamp - startTime) / 1000);
    rafId = requestAnimationFrame(animate);
  }

  resize();

  if (prefersReducedMotion) {
    drawFrame(0);
  } else {
    rafId = requestAnimationFrame(animate);
  }

  // El contenedor arranca oculto (la pestaña Hojas no es la activa al
  // cargar), así que un simple listener de "resize" de window no basta:
  // ResizeObserver también dispara cuando el contenedor pasa de 0x0 a su
  // tamaño real al activar la pestaña.
  if (typeof ResizeObserver !== "undefined") {
    const resizeObserver = new ResizeObserver(() => {
      resize();
      if (prefersReducedMotion) drawFrame(0);
    });
    resizeObserver.observe(container);
  } else {
    window.addEventListener("resize", () => {
      resize();
      if (prefersReducedMotion) drawFrame(0);
    });
  }

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      if (rafId != null) { cancelAnimationFrame(rafId); rafId = null; }
    } else if (!prefersReducedMotion && rafId == null) {
      startTime = null;
      rafId = requestAnimationFrame(animate);
    }
  });

  if (typeof IntersectionObserver !== "undefined") {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) {
          if (rafId != null) { cancelAnimationFrame(rafId); rafId = null; }
        } else if (!prefersReducedMotion && rafId == null && !document.hidden) {
          startTime = null;
          rafId = requestAnimationFrame(animate);
        }
      });
    }, { threshold: 0.05 });
    observer.observe(container);
  }
}
