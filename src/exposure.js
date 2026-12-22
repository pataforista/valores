"use strict";

import { metaphorScene, emptyScene } from "./scenes.js";
import { getActiveValues } from "./values.js";
import { LS, safeJSONParse, toast, escapeHTML, showConfirmModal, showPromptModal, prefersReducedMotion, goToTab } from "./utils.js";
import { SoundFX, isSoundEnabled } from "./audio.js";
import { CompassAvatar } from "./avatar.js";
import { updateExposureAchievements } from "./achievements.js";
import { renderIcon } from "./icons.js";

// Las metáforas se mantienen deliberadamente vívidas pero sin imágenes de
// sangre, tortura o amenaza de muerte: son un recordatorio de "no pelees
// con el malestar, sigue actuando hacia tus valores", no una inducción de
// pánico en una app de autoayuda sin supervisión clínica.
const METAPHORS = {
    monster: {
        text: "Imagina un monstruo enorme al otro lado de un abismo, sosteniendo el otro extremo de una cuerda atada a tu cintura. Cuanto más fuerte tiras para alejarte, más se acerca él y más se cansan tus brazos. Soltar la cuerda no lo hace desaparecer — sigue ahí, rugiendo — pero tus manos quedan libres para caminar hacia lo que te importa, con él todavía a la distancia.",
        reminders: [
            "Suelta la cuerda: no hace falta ganarle, solo dejar de tirar.",
            "El monstruo puede seguir rugiendo. Tus manos están libres para caminar.",
            "No estás eliminando el miedo. Estás eligiendo no pelearte con él.",
            "Sigue de largo hacia tu montaña, aunque él se quede rugiendo atrás."
        ]
    },
    bus: {
        text: "Eres quien conduce el autobús de tu vida. El miedo es un pasajero ruidoso que grita desde atrás que frenes, que des la vuelta, que no sigas. No puedes echarlo del autobús ni hacerlo callar. Pero el volante lo tienes tú: puedes seguir manejando hacia tu destino mientras él grita.",
        reminders: [
            "Deja que grite en el asiento de atrás. Tú sigues manejando.",
            "No necesitas que se calle para llegar a destino.",
            "El volante es tuyo. Su voz es solo ruido de fondo.",
            "Sigue conduciendo hacia lo que importa, pasajero y todo."
        ]
    }
};

let hierarchyItems = migrateHierarchyItems(safeJSONParse(localStorage.getItem(LS.exposureItems), []));
let logEntries = migrateLogEntries(safeJSONParse(localStorage.getItem(LS.exposureLog), []));

// Versiones anteriores puntuaban por malestar anticipado (SUDs, 0-10). El modelo
// ACT puntúa por interferencia con el valor (0-100): convertimos lo antiguo una
// sola vez para no perder el trabajo ya guardado por el usuario.
function migrateHierarchyItems(items) {
    let changed = false;
    const migrated = items.map(item => {
        if (item.interference !== undefined) return item;
        changed = true;
        return { ...item, interference: Math.round((item.sudsExpected ?? 5) * 10) };
    });
    if (changed) localStorage.setItem(LS.exposureItems, JSON.stringify(migrated));
    return migrated;
}

function migrateLogEntries(entries) {
    let changed = false;
    const migrated = entries.map(entry => {
        if (entry.interferenceBefore !== undefined) return entry;
        changed = true;
        return {
            ...entry,
            interferenceBefore: Math.round((entry.sudsBefore ?? 5) * 10),
            interferenceAfter: Math.round((entry.sudsAfter ?? entry.sudsBefore ?? 5) * 10),
            acceptance: null,
            presence: null,
            actionCompleted: null
        };
    });
    if (changed) localStorage.setItem(LS.exposureLog, JSON.stringify(migrated));
    return migrated;
}

let currentItem = null;
let listRendered = false;
let startTime = null;
let elapsedTimerId = null;
let reminderTimerId = null;
let reminderIdx = 0;

// Traduce el número del slider a una palabra, para no obligar al usuario a
// interpretar una escala 0-100 sin ayuda.
function wordForScore(value) {
    if (value <= 15) return "Nada";
    if (value <= 35) return "Un poco";
    if (value <= 65) return "Algo";
    if (value <= 85) return "Bastante";
    return "Mucho";
}

// La interferencia "actual" de una situación es la del último registro
// practicado (si existe), no la puntuación inicial: así la jerarquía
// refleja el progreso real, no solo la primera estimación.
function getCurrentInterference(item) {
    const entriesForItem = logEntries.filter(e => e.itemId === item.id);
    if (entriesForItem.length === 0) return item.interference;
    return entriesForItem[entriesForItem.length - 1].interferenceAfter;
}

function getSuggestedItem() {
    return [...hierarchyItems]
        .map(item => ({ item, current: getCurrentInterference(item) }))
        .filter(x => x.current > 10)
        .sort((a, b) => a.current - b.current)[0]?.item ?? null;
}

export function initExposureModule() {
    const form = document.getElementById("exposureForm");
    if (!form) return;

    renderExposureValueOptions();
    renderHierarchyList();
    renderLogList();

    document.getElementById("toggleExposureGuide")?.addEventListener("click", (e) => {
        const btn = e.currentTarget;
        const panel = document.getElementById("exposureGuidePanel");
        const isHidden = panel.style.display === "none" || !panel.style.display;
        panel.style.display = isHidden ? "block" : "none";
        btn.setAttribute("aria-expanded", String(isHidden));
    });

    ["exposureInterference", "exposureAcceptance", "exposurePresence", "exposureInterferenceAfter"].forEach(id => {
        const input = document.getElementById(id);
        const updateReadout = () => {
            document.getElementById(`${id}Num`).textContent = input.value;
            document.getElementById(`${id}Word`).textContent = wordForScore(Number(input.value));
        };
        input?.addEventListener("input", updateReadout);
        if (input) updateReadout();
    });

    const interferenceInput = document.getElementById("exposureInterference");

    document.getElementById("exposureWillingness")?.addEventListener("change", (e) => {
        const startBtn = document.getElementById("exposureStartBtn");
        if (startBtn) startBtn.disabled = !e.target.checked;
    });

    form.addEventListener("submit", (e) => {
        e.preventDefault();
        const value = document.getElementById("exposureValue").value;
        const situation = document.getElementById("exposureSituation").value.trim();
        const interferenceVal = Number(interferenceInput.value);

        if (!value) {
            toast("Primero elige al menos un valor");
            return;
        }
        if (!situation) {
            toast("Escribe qué situación evitas");
            document.getElementById("exposureSituation").focus();
            return;
        }

        hierarchyItems.push({
            id: Date.now(),
            value,
            situation,
            interference: interferenceVal
        });
        localStorage.setItem(LS.exposureItems, JSON.stringify(hierarchyItems));
        localStorage.setItem(LS.exposureLastValue, value);

        document.getElementById("exposureSituation").value = "";
        interferenceInput.value = 50;
        interferenceInput.dispatchEvent(new Event("input"));

        renderHierarchyList();
        toast("Un escalón más en tu escalera");
        document.getElementById("exposureSituation").focus({ preventScroll: true });
    });

    const metaphorSelect = document.getElementById("exposureMetaphorSelect");
    const savedMetaphor = localStorage.getItem(LS.exposureMetaphor);
    if (savedMetaphor && METAPHORS[savedMetaphor]) metaphorSelect.value = savedMetaphor;
    updateMetaphorText();
    metaphorSelect?.addEventListener("change", () => {
        localStorage.setItem(LS.exposureMetaphor, metaphorSelect.value);
        updateMetaphorText();
    });

    document.getElementById("exposureGoToBreathing")?.addEventListener("click", (e) => {
        e.preventDefault();
        goToTab("sos");
        document.getElementById("breathToggle")?.scrollIntoView({ block: "center" });
        toast("Tu práctica te espera en Miedos");
    });

    document.getElementById("exposureStartBtn")?.addEventListener("click", beginExposure);
    document.getElementById("exposureFinishBtn")?.addEventListener("click", finishDuringStage);
    document.getElementById("exposureSaveBtn")?.addEventListener("click", saveExposureLog);
    document.getElementById("exposureGoToValues")?.addEventListener("click", () => goToTab("values"));
    document.getElementById("exposureCancelBtn1")?.addEventListener("click", cancelPractice);
    document.getElementById("exposureCancelBtn2")?.addEventListener("click", async () => {
        const ok = await showConfirmModal(
            "¿Dejarlo por ahora?",
            "Retirarte también es información. Si eliges «Terminar exposición» puedes registrar hasta dónde llegaste; si sales, no se guarda nada.",
            { okText: "Salir sin guardar", cancelText: "Seguir aquí" }
        );
        if (ok) cancelPractice();
    });
    document.getElementById("exposureNextStepBtn")?.addEventListener("click", () => {
        const suggested = getSuggestedItem();
        if (suggested) startPractice(suggested);
    });
}

function updateMetaphorText() {
    const metaphorSelect = document.getElementById("exposureMetaphorSelect");
    const textEl = document.getElementById("exposureMetaphorText");
    if (!metaphorSelect || !textEl) return;
    textEl.textContent = METAPHORS[metaphorSelect.value].text;
    document.getElementById("exposureMetaphorScene").innerHTML = metaphorScene(metaphorSelect.value);
}

export function renderExposureValueOptions() {
    const select = document.getElementById("exposureValue");
    if (!select) return;
    select.innerHTML = "";
    const values = getActiveValues();
    select.hidden = values.length === 0;
    const goBtn = document.getElementById("exposureGoToValues");
    if (goBtn) goBtn.hidden = values.length > 0;
    values.forEach(v => {
        const opt = document.createElement("option");
        opt.value = v.name;
        opt.textContent = v.name;
        select.appendChild(opt);
    });

    const lastValue = localStorage.getItem(LS.exposureLastValue);
    if (lastValue && values.some(v => v.name === lastValue)) select.value = lastValue;
}

export function syncCustomValueRename(oldName, newName) {
    let itemsChanged = false;
    hierarchyItems.forEach(item => {
        if (item.value === oldName) {
            item.value = newName;
            itemsChanged = true;
        }
    });
    if (itemsChanged) {
        localStorage.setItem(LS.exposureItems, JSON.stringify(hierarchyItems));
        renderHierarchyList();
    }

    let logChanged = false;
    logEntries.forEach(entry => {
        if (entry.value === oldName) {
            entry.value = newName;
            logChanged = true;
        }
    });
    if (logChanged) {
        localStorage.setItem(LS.exposureLog, JSON.stringify(logEntries));
        renderLogList();
    }
}

function renderHierarchyList() {
    const list = document.getElementById("exposureHierarchyList");
    if (!list) return;
    list.innerHTML = "";

    renderNextStepBanner();
    // Con la escalera ya armada, el formulario se pliega para dejar la lista a la vista.
    const details = document.getElementById("exposureFormDetails");
    if (details && !listRendered) details.open = hierarchyItems.length === 0;
    listRendered = true;

    const suggested = getSuggestedItem();
    const sorted = hierarchyItems
        .map(item => ({ item, current: getCurrentInterference(item) }))
        .sort((a, b) => a.current - b.current);

    if (sorted.length === 0) {
        const li = document.createElement("li");
        li.className = "empty-state-item";
        li.innerHTML = `${emptyScene("exposure")}<p>Aún no hay escalones. Empieza por algo que evitas y que te aleja solo un poco de lo que te importa.</p>`;
        list.appendChild(li);
        return;
    }

    sorted.forEach(({ item, current }) => {
        const li = document.createElement("li");
        const isMastered = current <= 10;
        li.className = `action-item${isMastered ? " mastered" : ""}`;
        const changed = current !== item.interference;
        const scoreText = changed
            ? `<span class="score-badge">${current}/100</span> <small>(empezó en ${item.interference})</small>`
            : `<span class="score-badge">${current}/100</span>`;
        const tag = isMastered
            ? "<span class=\"mastered-tag\">Completada</span>"
            : (suggested?.id === item.id ? "<span class=\"mastered-tag next-tag\">Próximo paso</span>" : "");
        li.innerHTML = `
            <div class="path-item-body">
                <strong>${escapeHTML(item.situation)}</strong> ${tag}
                <p class="hint">Hacia ${escapeHTML(item.value)} · te bloquea ${scoreText}</p>
                <div class="step-meter" aria-hidden="true"><span style="width:${Number(current)}%"></span></div>
            </div>
            <button class="btn btn-sm primary practice-btn" type="button">Practicar</button>
            <button class="mini-btn edit-item" type="button" title="Editar situación" aria-label="Editar situación">${renderIcon("edit", { size: 14 })}</button>
            <button class="mini-btn remove-item" title="Eliminar de la jerarquía" aria-label="Eliminar de la jerarquía">${renderIcon("trash", { size: 14 })}</button>
        `;
        li.querySelector(".practice-btn").addEventListener("click", () => startPractice(item));
        li.querySelector(".edit-item").addEventListener("click", async () => {
            const text = await showPromptModal("Editar situación", item.situation, { okText: "Guardar" });
            if (!text) return;
            item.situation = text;
            saveHierarchy();
        });
        li.querySelector(".remove-item").addEventListener("click", () => {
            const before = hierarchyItems;
            hierarchyItems = hierarchyItems.filter(i => i.id !== item.id);
            if (currentItem?.id === item.id) cancelPractice();
            saveHierarchy();
            toast("Situación quitada", { actionLabel: "Deshacer", onAction: () => { hierarchyItems = before; saveHierarchy(); } });
        });
        list.appendChild(li);
    });
}

function saveHierarchy() {
    localStorage.setItem(LS.exposureItems, JSON.stringify(hierarchyItems));
    renderHierarchyList();
}

function renderNextStepBanner() {
    const banner = document.getElementById("exposureNextStepBanner");
    if (!banner) return;
    const suggested = getSuggestedItem();
    // Con una sola situación, su tarjeta ya dice "Próximo paso": el banner solo repetiría.
    if (!suggested || hierarchyItems.length < 2) {
        banner.hidden = true;
        return;
    }
    banner.hidden = false;
    document.getElementById("exposureNextStepText").textContent = `${suggested.situation}, hacia tu valor de ${suggested.value}`;
}

function renderLogList() {
    const list = document.getElementById("exposureLogList");
    if (!list) return;
    list.innerHTML = "";

    if (logEntries.length === 0) {
        const li = document.createElement("li");
        li.className = "empty-state-item";
        li.textContent = "Aquí quedará cada práctica, con lo que notaste y aprendiste.";
        list.appendChild(li);
        return;
    }

    const actionLabels = { yes: "acción completa", partial: "acción a medias", no: "se retiró" };

    [...logEntries].reverse().forEach(entry => {
        const li = document.createElement("li");
        li.className = "action-item";
        const dateText = new Date(entry.date).toLocaleString("es-MX", { dateStyle: "short", timeStyle: "short" });
        const actionText = actionLabels[entry.actionCompleted] || "";
        const actMeasures = (entry.acceptance !== null && entry.acceptance !== undefined)
            ? `<br>apertura <span class="score-badge">${entry.acceptance}/100</span> · presencia <span class="score-badge">${entry.presence}/100</span>${actionText ? ` · ${actionText}` : ""}`
            : "";
        li.innerHTML = `
            <div style="flex:1">
                <strong>${escapeHTML(entry.situation)}</strong>
                <p class="hint">${escapeHTML(entry.value)} · te bloqueaba <span class="score-badge">${entry.interferenceBefore} → ${entry.interferenceAfter}/100</span>${actMeasures}<br>
                Fecha: ${escapeHTML(dateText)}${entry.reflection ? `<br>Reflexión: ${escapeHTML(entry.reflection)}` : ""}</p>
            </div>
            <button class="mini-btn remove-log" title="Eliminar registro" aria-label="Eliminar registro">${renderIcon("trash", { size: 14 })}</button>
        `;
        li.querySelector(".remove-log").addEventListener("click", async () => {
            const ok = await showConfirmModal("¿Eliminar registro?", "¿Seguro que deseas eliminar este registro de exposición?");
            if (!ok) return;
            logEntries = logEntries.filter(e => e.id !== entry.id);
            localStorage.setItem(LS.exposureLog, JSON.stringify(logEntries));
            renderLogList();
        });
        list.appendChild(li);
    });
}

const STAGES = ["Preparación", "En curso", "Reflexión"];
function setStage(index) {
    document.getElementById("exposureStageLabel").textContent = STAGES[index];
    ["exposurePrepStage", "exposureDuringStage", "exposureAfterStage"].forEach((id, i) => {
        document.getElementById(id).hidden = i !== index;
    });
    document.querySelectorAll("#exposureStages li").forEach((li, i) => {
        li.classList.toggle("done", i < index);
        li.classList.toggle("current", i === index);
    });
    const panel = document.getElementById("exposurePracticePanel");
    panel.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "start" });
    panel.focus({ preventScroll: true });
}

function startPractice(item) {
    // Con una práctica en marcha, abrir otra dejaba dos cronómetros corriendo.
    if (currentItem && startTime && !document.getElementById("exposureDuringStage").hidden) {
        toast("Ya tienes una práctica en curso");
        document.getElementById("exposurePracticePanel").scrollIntoView({ block: "start" });
        return;
    }
    currentItem = item;
    const panel = document.getElementById("exposurePracticePanel");
    panel.hidden = false;
    setStage(0);

    document.getElementById("exposureItemSummary").textContent = `${item.situation} (${item.value})`;
    const willingness = document.getElementById("exposureWillingness");
    if (willingness) willingness.checked = false;
    const startBtn = document.getElementById("exposureStartBtn");
    if (startBtn) startBtn.disabled = true;

    updateMetaphorText();
    CompassAvatar.speak("Vas a tu ritmo. No hace falta que el malestar llegue a cero.", "neutral");
}

// Timer para práctica de exposición; se pausa al cambiar de pestaña para no
// inflar el cronómetro cuando el usuario vuelve más tarde.
let practicePausedAt = null;
let currentReminders = [];

document.addEventListener("visibilitychange", () => {
    if (document.hidden && elapsedTimerId) {
        // Pausar cronómetro: registrar cuándo se detuvo
        practicePausedAt = Date.now();
        stopPracticeTimers();
    } else if (!document.hidden && practicePausedAt != null) {
        // Reanudar: corregir startTime para compensar la pausa
        const pausedDuration = Date.now() - practicePausedAt;
        startTime += pausedDuration;
        practicePausedAt = null;
        updateElapsedDisplay();
        elapsedTimerId = setInterval(updateElapsedDisplay, 1000);
        const reminders = currentReminders;
        reminderTimerId = setInterval(() => {
            reminderIdx = (reminderIdx + 1) % reminders.length;
            document.getElementById("exposureDuringReminder").textContent = reminders[reminderIdx];
        }, 8000);
    }
});

function beginExposure() {
    setStage(1);

    startTime = Date.now();
    reminderIdx = 0;
    const metaphorKey = document.getElementById("exposureMetaphorSelect").value;
    const reminders = METAPHORS[metaphorKey].reminders;
    currentReminders = reminders;
    document.getElementById("exposureDuringReminder").textContent = reminders[0];

    updateElapsedDisplay();
    elapsedTimerId = setInterval(updateElapsedDisplay, 1000);
    reminderTimerId = setInterval(() => {
        reminderIdx = (reminderIdx + 1) % reminders.length;
        document.getElementById("exposureDuringReminder").textContent = reminders[reminderIdx];
    }, 8000);
}

function updateElapsedDisplay() {
    const elapsedSec = Math.floor((Date.now() - startTime) / 1000);
    const mm = String(Math.floor(elapsedSec / 60)).padStart(2, "0");
    const ss = String(elapsedSec % 60).padStart(2, "0");
    const displayEl = document.getElementById("exposureTimerDisplay");
    if (displayEl) displayEl.textContent = `${mm}:${ss}`;
}

function stopPracticeTimers() {
    if (elapsedTimerId) { clearInterval(elapsedTimerId); elapsedTimerId = null; }
    if (reminderTimerId) { clearInterval(reminderTimerId); reminderTimerId = null; }
}

function finishDuringStage() {
    stopPracticeTimers();
    practicePausedAt = null;
    startTime = null;
    setStage(2);

    const acceptance = document.getElementById("exposureAcceptance");
    const presence = document.getElementById("exposurePresence");
    const interferenceAfter = document.getElementById("exposureInterferenceAfter");
    acceptance.value = 50;
    acceptance.dispatchEvent(new Event("input"));
    presence.value = 50;
    presence.dispatchEvent(new Event("input"));
    document.getElementById("exposureActionCompleted").value = "yes";
    const currentInterf = getCurrentInterference(currentItem);
    interferenceAfter.value = currentInterf;
    interferenceAfter.dispatchEvent(new Event("input"));
    document.getElementById("exposureReflection").value = "";
}

function cancelPractice() {
    stopPracticeTimers();
    practicePausedAt = null;
    startTime = null;
    currentItem = null;
    document.getElementById("exposurePracticePanel").hidden = true;
}

function saveExposureLog() {
    if (!currentItem) return;

    const interferenceAfter = Number(document.getElementById("exposureInterferenceAfter").value);
    // Guarda la interferencia vigente al momento de cerrar, no la inicial del ítem
    const interferenceBeforeSaved = getCurrentInterference(currentItem);

    const entry = {
        id: Date.now(),
        itemId: currentItem.id,
        situation: currentItem.situation,
        value: currentItem.value,
        interferenceBefore: interferenceBeforeSaved,
        interferenceAfter: interferenceAfter,
        acceptance: Number(document.getElementById("exposureAcceptance").value),
        presence: Number(document.getElementById("exposurePresence").value),
        actionCompleted: document.getElementById("exposureActionCompleted").value,
        reflection: document.getElementById("exposureReflection").value.trim(),
        date: new Date().toISOString()
    };

    logEntries.push(entry);
    localStorage.setItem(LS.exposureLog, JSON.stringify(logEntries));
    updateExposureAchievements(logEntries);

    document.getElementById("exposurePracticePanel").hidden = true;
    currentItem = null;

    renderLogList();
    renderHierarchyList();
    toast("Exposición registrada");
    if (isSoundEnabled()) SoundFX.success();
    CompassAvatar.speak(entry.actionCompleted === "no"
        ? "Te acercaste y miraste qué pasó. Eso también es práctica."
        : "Actuaste por lo que te importa, con el malestar presente.", "happy");
}
