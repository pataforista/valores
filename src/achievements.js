"use strict";

import { LS, toast, safeJSONParse, prefersReducedMotion, attachModalKeyboard } from "./utils.js";
import { SoundFX, isSoundEnabled } from "./audio.js";
import { renderIcon } from "./icons.js";

// Definición de logros
const ACHIEVEMENTS = [
    { id: "first_action", icon: "leaf", tint: "sage", label: "Primer paso", desc: "Completaste tu primera acción comprometida." },
    { id: "five_actions", icon: "path", tint: "sage", label: "Camino recorrido", desc: "Has completado 5 acciones comprometidas." },
    { id: "ten_actions", icon: "mountain", tint: "sage", label: "Compromiso firme", desc: "Has completado 10 acciones comprometidas." },
    { id: "bullseye_first", icon: "target", tint: "sky", label: "Primera diana", desc: "Guardaste tu primera evaluación de la diana." },
    { id: "bullseye_week", icon: "calendar", tint: "sky", label: "Constancia", desc: "Has actualizado la diana con al menos una semana de diferencia." },
    { id: "bullseye_100", icon: "compass", tint: "sky", label: "Mantener dirección", desc: "Guardaste un área vital en 100, plena coherencia." },
    { id: "first_exposure", icon: "heart", tint: "lavender", label: "Exposición inicial", desc: "Completaste tu primera práctica de exposición." },
    { id: "five_exposures", icon: "medal", tint: "lavender", label: "Práctica consolidada", desc: "Completaste 5 prácticas de exposición." },
];

let achieved = safeJSONParse(localStorage.getItem(LS.achievements), []);
let celebrationActive = false;

/**
 * Comprueba si un logro ya ha sido desbloqueado.
 */
export function isAchieved(id) {
    return achieved.includes(id);
}

/**
 * Desbloquea un logro, muestra celebración y guarda.
 */
export function unlockAchievement(id, { silent = false } = {}) {
    if (achieved.includes(id)) return;
    const ach = ACHIEVEMENTS.find(a => a.id === id);
    if (!ach) return;

    achieved.push(id);
    localStorage.setItem(LS.achievements, JSON.stringify(achieved));
    if (!silent) celebrate(ach);
}

/**
 * Muestra una celebración (hojas + toast + sonido).
 */
function celebrate(ach) {
    // Toast especial
    toast(`Logro alcanzado: ${ach.label}`);

    // Sonido de éxito
    if (isSoundEnabled()) SoundFX.success();

    // Lluvia de hojas
    launchLeaves();

    // Mostrar notificación nativa si está disponible
    if ("Notification" in window && Notification.permission === "granted") {
        new Notification("Logro alcanzado", {
            body: `${ach.label}\n${ach.desc}`,
            icon: "./icons/icon-192.png",
        });
    }
}

/**
 * Lluvia breve de hojas (en vez de confeti genérico): mismo mundo visual que
 * el arroyo. Se omite si la persona prefiere menos movimiento.
 */
function launchLeaves() {
    if (celebrationActive || prefersReducedMotion()) return;
    celebrationActive = true;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = window.innerWidth;
    const height = window.innerHeight;
    const canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    canvas.style.cssText = "position:fixed; inset:0; width:100%; height:100%; pointer-events:none; z-index:9000;";
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    document.body.appendChild(canvas);

    const ctx = canvas.getContext("2d");
    ctx.scale(dpr, dpr);
    const colors = ["#9FD8C3", "#A9C9F0", "#C6B8F0", "#F4BFA6", "#F2D48E", "#7FBF8E"];
    const leaves = Array.from({ length: Math.min(46, Math.round(width / 14)) }, () => ({
        x: Math.random() * width,
        y: -20 - Math.random() * height * 0.5,
        size: 7 + Math.random() * 8,
        color: colors[Math.floor(Math.random() * colors.length)],
        fall: 130 + Math.random() * 120,
        sway: 14 + Math.random() * 26,
        phase: Math.random() * Math.PI * 2,
        spin: 1 + Math.random() * 1.6
    }));

    const DURATION = 3200;
    let start = null;
    const draw = (now) => {
        start ??= now;
        const elapsed = now - start;
        if (elapsed >= DURATION) {
            canvas.remove();
            celebrationActive = false;
            return;
        }
        const t = elapsed / 1000;
        ctx.clearRect(0, 0, width, height);
        ctx.globalAlpha = Math.min(1, (DURATION - elapsed) / 700);
        leaves.forEach(l => {
            ctx.save();
            ctx.translate(l.x + Math.sin(t * 2 + l.phase) * l.sway, l.y + t * l.fall);
            ctx.rotate(Math.sin(t * l.spin + l.phase) * 1.2);
            ctx.fillStyle = l.color;
            ctx.beginPath();
            ctx.moveTo(-l.size, 0);
            ctx.quadraticCurveTo(0, -l.size * 0.8, l.size, 0);
            ctx.quadraticCurveTo(0, l.size * 0.8, -l.size, 0);
            ctx.fill();
            ctx.restore();
        });
        requestAnimationFrame(draw);
    };
    requestAnimationFrame(draw);
}

/**
 * Actualiza el contador de acciones completadas y verifica logros.
 */
export function updateAchievements(actions, options) {
    const done = actions.filter(a => a.done).length;

    if (done >= 1) unlockAchievement("first_action", options);
    if (done >= 5) unlockAchievement("five_actions", options);
    if (done >= 10) unlockAchievement("ten_actions", options);

    // Guardar conteo actual
    localStorage.setItem(LS.totalActionsDone, String(done));
}

/**
 * Actualiza los logros relacionados con el módulo de exposición.
 */
export function updateExposureAchievements(log, options) {
    const count = log.length;
    if (count >= 1) unlockAchievement("first_exposure", options);
    if (count >= 5) unlockAchievement("five_exposures", options);
}

/**
 * Inicializa el módulo de logros.
 */
export function initAchievements() {
    // Verificar logros al inicio
    const actions = safeJSONParse(localStorage.getItem(LS.actions), []);
    // Al arrancar se ponen al día sin fiesta: celebrar es para lo que acaba de ocurrir.
    updateAchievements(actions, { silent: true });

    const exposureLog = safeJSONParse(localStorage.getItem(LS.exposureLog), []);
    updateExposureAchievements(exposureLog, { silent: true });

    document.getElementById("achievementsBtn")?.addEventListener("click", showAchievements);
}

function showAchievements() {
    const opener = document.getElementById("menuToggleBtn");
    const items = getAchievementList();
    const count = items.filter(a => a.unlocked).length;
    const modal = document.createElement("div");
    modal.className = "carousel-modal";
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.setAttribute("aria-labelledby", "achievementsTitle");
    modal.style.display = "flex";
    modal.innerHTML = `
        <div class="carousel-wrap text-left">
            <h2 id="achievementsTitle" class="primary-title-modal">Mis logros</h2>
            <p class="hint">${count} de ${items.length}. Marcan pasos dados, no una calificación.</p>
            <ul class="list-clean achievement-list">
                ${items.map(a => `
                    <li class="achievement${a.unlocked ? " unlocked" : ""}">
                        <span class="achievement-badge tint-${a.tint}" aria-hidden="true">${renderIcon(a.unlocked ? a.icon : "lock", { size: 20 })}</span>
                        <span><strong>${a.label}</strong><small>${a.desc}${a.unlocked ? "" : " (pendiente)"}</small></span>
                    </li>`).join("")}
            </ul>
            <button class="btn primary btn-block" type="button">Cerrar</button>
        </div>`;
    document.body.appendChild(modal);
    const close = () => { modal.remove(); opener?.focus(); };
    const closeBtn = modal.querySelector(".btn");
    closeBtn.addEventListener("click", close);
    modal.addEventListener("click", (e) => { if (e.target === modal) close(); });
    attachModalKeyboard(modal, close);
    closeBtn.focus();
}

/**
 * Devuelve la lista de logros con estado.
 */
function getAchievementList() {
    return ACHIEVEMENTS.map(a => ({
        ...a,
        unlocked: achieved.includes(a.id),
    }));
}
