"use strict";

// Tarjeta "Tu camino": dice en una frase cuál es el siguiente paso útil según
// lo que la persona ya hizo, para que las seis ventanas se lean como un
// recorrido y no como seis herramientas sueltas.

import { LS, safeJSONParse, formatDateText, goToTab, onDataChange } from "./utils.js";
import { getActiveValues } from "./values.js";
import { getCommittedActions } from "./ui_path.js";

const HIDDEN_KEY = "vv_guide_hidden_v1";
const MIN_VALUES = 3;
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

function readState() {
    const values = getActiveValues().length;
    const history = safeJSONParse(localStorage.getItem(LS.bullseyeHistory), []);
    const actions = getCommittedActions();
    return { values, history, actions };
}

function getSteps({ values, history, actions }) {
    return [
        { label: "Elegir", done: values >= MIN_VALUES },
        { label: "Evaluar", done: history.length > 0 },
        { label: "Planear", done: actions.length > 0 },
        { label: "Actuar", done: actions.some(a => a.done) }
    ];
}

function getNext({ values, history, actions }) {
    if (values < MIN_VALUES) {
        const left = MIN_VALUES - values;
        return {
            text: values === 0
                ? "Elige al menos 3 valores que quieras cuidar en tu vida."
                : `Vas bien: elige ${left} ${left === 1 ? "valor" : "valores"} más para empezar.`,
            cta: "Ver el mazo",
            run: () => document.querySelector(".deck-filters")?.scrollIntoView({ behavior: "smooth", block: "start" })
        };
    }
    if (history.length === 0) {
        return { text: "¿Qué tan cerca estás hoy de esos valores? Márcalo en la Diana.", cta: "Ir a la Diana", run: () => goToTab("bullseye") };
    }
    if (actions.length === 0) {
        return { text: "Convierte un valor en un paso pequeño para esta semana.", cta: "Crear un paso", run: () => goToTab("path") };
    }
    const pending = actions.filter(a => !a.done);
    if (pending.length > 0) {
        const next = [...pending].sort((a, b) => new Date(a.date) - new Date(b.date))[0];
        return { text: `Tu próximo paso: ${next.title} (${formatDateText(next.date)}).`, cta: "Ver mi Sendero", run: () => goToTab("path") };
    }
    const last = history[history.length - 1];
    if (last && Date.now() - new Date(last.date).getTime() > WEEK_MS) {
        return { text: "Pasó más de una semana desde tu última Diana. ¿Algo se movió?", cta: "Actualizar Diana", run: () => goToTab("bullseye") };
    }
    return { text: "Terminaste tus pasos pendientes. ¿Cuál sería el siguiente, igual de pequeño?", cta: "Crear otro paso", run: () => goToTab("path") };
}

function renderGuide() {
    const card = document.getElementById("guideCard");
    if (!card) return;
    if (localStorage.getItem(HIDDEN_KEY) === "true") {
        card.hidden = true;
        return;
    }
    const state = readState();
    const steps = getSteps(state);
    const next = getNext(state);
    const current = steps.findIndex(s => !s.done);

    card.hidden = false;
    document.getElementById("guideSteps").innerHTML = steps.map((s, i) => `
        <li class="guide-step${s.done ? " done" : ""}${i === current ? " current" : ""}"${i === current ? " aria-current=\"step\"" : ""}>
            <span class="guide-step-dot" aria-hidden="true">${s.done ? "✓" : i + 1}</span>
            <span>${s.label}<span class="sr-only">${s.done ? " (hecho)" : ""}</span></span>
        </li>`).join("");
    document.getElementById("guideText").textContent = next.text;
    const cta = document.getElementById("guideCta");
    cta.textContent = next.cta;
    cta.onclick = next.run;
}

export function showGuide() {
    localStorage.removeItem(HIDDEN_KEY);
    renderGuide();
}

export function initGuide() {
    document.getElementById("guideHide")?.addEventListener("click", () => {
        localStorage.setItem(HIDDEN_KEY, "true");
        renderGuide();
        document.getElementById("tab-values")?.focus({ preventScroll: true });
    });
    onDataChange(renderGuide);
    renderGuide();
}
