"use strict";

import { emptyScene } from "./scenes.js";
import { el } from "./dom.js";
import { getActiveValues } from "./values.js";
import { getDomainOf } from "./illustrations.js";
import { LS, safeJSONParse, toast, escapeHTML, copyToClipboard, AREA_LABELS, formatDateText, showCopyFallbackModal, showConfirmModal, showPromptModal, prefersReducedMotion, emitDataChange, goToTab, toLocalInputValue, normalizeText } from "./utils.js";
import { SoundFX, isSoundEnabled } from "./audio.js";
import { CompassAvatar } from "./avatar.js";
import { updateAchievements } from "./achievements.js";
import { renderIcon } from "./icons.js";

let committedActions = safeJSONParse(localStorage.getItem(LS.actions), []);
let internalBarriers = [];
let externalBarriers = [];
let pendingAction = null;
// Si la persona eligió el área a mano, cambiar de valor ya no la sobrescribe.
let areaChosenByHand = false;
const smartTouched = new Set();
let updateSmartSummary = () => {};

export function getCommittedActions() { return committedActions; }

export function initPathModule() {
    if (!el.actionForm) return;

    renderActionValueOptions();
    renderActionsList();
    updateAchievements(committedActions, { silent: true });
    initDateChips();
    initQuickFill();

    // Suggest Skill Logic
    document.getElementById("suggestSkillBtn")?.addEventListener("click", () => {
        const val = el.internalBarrier.value;
        if (!val.trim()) {
            toast("Escribe primero el obstáculo");
            el.internalBarrier.focus();
            return;
        }
        const suggested = suggestMindfulnessSkill(val);
        if (suggested) {
            el.mindfulnessSkill.value = suggested;
            document.getElementById("mindfulnessHint").textContent = `Prueba con ${suggested}: ${SKILL_HINTS[suggested]}`;
        }
    });

    document.getElementById("addInternalBarrier")?.addEventListener("click", () => {
        if (!addInternalBarrier()) {
            toast("Escribe el obstáculo para agregarlo");
            el.internalBarrier.focus();
        }
    });

    document.getElementById("addExternalBarrier")?.addEventListener("click", () => {
        if (!addExternalBarrier()) {
            toast("Escribe el obstáculo y qué harías si ocurre");
            (el.externalBarrier.value.trim() ? el.externalPlan : el.externalBarrier).focus();
        }
    });

    // Enter agrega el obstáculo; antes enviaba el formulario completo.
    const enterClicks = (input, buttonId) => input?.addEventListener("keydown", (e) => {
        if (e.key !== "Enter") return;
        e.preventDefault();
        document.getElementById(buttonId)?.click();
    });
    enterClicks(el.internalBarrier, "addInternalBarrier");
    enterClicks(el.externalBarrier, "addExternalBarrier");
    enterClicks(el.externalPlan, "addExternalBarrier");

    updateSmartSummary = () => {
        const smartSpecific = document.getElementById("smartSpecific")?.checked;
        const smartMeaningful = document.getElementById("smartMeaningful")?.checked;
        const smartAdaptive = document.getElementById("smartAdaptive")?.checked;
        const smartTimebound = document.getElementById("smartTimebound")?.checked;
        const hasResource = ["resTime", "resMoney", "resSkills"].some(id => document.getElementById(id)?.checked);
        const count = [smartSpecific, smartMeaningful, smartAdaptive, smartTimebound, hasResource].filter(Boolean).length;
        const summary = document.getElementById("smartStatusSummary");
        if (summary) {
            summary.textContent = count === 5 ? "5 de 5, listo" : `${count} de 5`;
        }
    };

    ["smartSpecific", "smartMeaningful", "smartAdaptive", "smartTimebound", "resTime", "resMoney", "resSkills"].forEach(id => {
        document.getElementById(id)?.addEventListener("change", () => {
            smartTouched.add(id);
            updateSmartSummary();
        });
    });
    syncAutoSmart();

    document.getElementById("declareCommitment")?.addEventListener("click", declareCommitment);
    document.getElementById("shareCommitment")?.addEventListener("click", shareCommitment);
    
    document.getElementById("discardCommitment")?.addEventListener("click", () => {
        pendingAction = null;
        localStorage.removeItem("vv_pending_action_v1");
        document.getElementById("commitmentPanel").hidden = true;
        resetForm();
        toast("Paso descartado");
        el.actionDesc.focus({ preventScroll: true });
    });

    el.actionForm.addEventListener("submit", (e) => {
        e.preventDefault();
        // Un obstáculo escrito pero no "agregado" también cuenta: antes se perdía.
        addInternalBarrier();
        addExternalBarrier();
        const action = {
            title: el.actionDesc.value.trim(),
            value: el.actionValue.value,
            area: el.actionArea.value,
            date: el.actionDate.value,
            internal: [...internalBarriers],
            external: [...externalBarriers],
            done: false,
            id: Date.now()
        };

        if (!action.title) {
            toast("Escribe qué harás");
            el.actionDesc.focus();
            return;
        }

        if (!action.value) {
            toast("Primero elige al menos un valor");
            document.getElementById("pathGoToValues")?.focus();
            return;
        }

        if (!action.date) {
            toast("Elige cuándo lo harás");
            el.actionDate.focus();
            return;
        }

        const inputDate = new Date(action.date);
        if (isNaN(inputDate.getTime())) {
            toast("Elige cuándo lo harás");
            el.actionDate.focus();
            return;
        }

        const smartSpecific = document.getElementById("smartSpecific")?.checked;
        const smartMeaningful = document.getElementById("smartMeaningful")?.checked;
        const smartAdaptive = document.getElementById("smartAdaptive")?.checked;
        const smartTimebound = document.getElementById("smartTimebound")?.checked;
        const hasResource = ["resTime", "resMoney", "resSkills"].some(id => document.getElementById(id)?.checked);
        const smartError = document.getElementById("smartError");

        const missing = [];
        if (!smartSpecific) missing.push("Específico (S)");
        if (!smartMeaningful) missing.push("Significativo (M)");
        if (!smartAdaptive) missing.push("Adaptativo (A)");
        if (!smartTimebound) missing.push("Acotado en el tiempo (T)");
        if (!hasResource) missing.push("Recursos identificados (R)");

        if (missing.length > 0) {
            if (smartError) {
                smartError.hidden = false;
                smartError.textContent = `Sin marcar: ${missing.join(", ")}. Puedes afinarlo o seguir así.`;
            }
        } else {
            if (smartError) smartError.hidden = true;
        }

        pendingAction = action;
        localStorage.setItem("vv_pending_action_v1", JSON.stringify(pendingAction));
        showCommitmentPanel(action);
        const panel = document.getElementById("commitmentPanel");
        panel.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "center" });
        panel.focus({ preventScroll: true });
    });

    // Restore pendingAction from localStorage
    const savedPending = safeJSONParse(localStorage.getItem("vv_pending_action_v1"), null);
    if (savedPending) {
        const active = getActiveValues();
        const valueExists = active.some(v => v.name === savedPending.value);
        if (valueExists) {
            pendingAction = savedPending;
            internalBarriers = pendingAction.internal || [];
            externalBarriers = pendingAction.external || [];
            renderInternalBarriers();
            renderExternalBarriers();
            showCommitmentPanel(pendingAction);
        } else {
            localStorage.removeItem("vv_pending_action_v1");
        }
    }
}

function addInternalBarrier() {
    const text = (el.internalBarrier.value || "").trim();
    if (!text) return false;
    internalBarriers.push({ text, skill: el.mindfulnessSkill.value });
    el.internalBarrier.value = "";
    renderInternalBarriers();
    return true;
}

function addExternalBarrier() {
    const text = (el.externalBarrier.value || "").trim();
    const plan = (el.externalPlan.value || "").trim();
    if (!text || !plan) return false;
    externalBarriers.push({ text, plan });
    el.externalBarrier.value = "";
    el.externalPlan.value = "";
    renderExternalBarriers();
    return true;
}

function resetForm() {
    el.actionForm.reset();
    internalBarriers = [];
    externalBarriers = [];
    areaChosenByHand = false;
    smartTouched.clear();
    renderInternalBarriers();
    renderExternalBarriers();
    const smartError = document.getElementById("smartError");
    if (smartError) smartError.hidden = true;
    syncFromValue();
    syncAutoSmart();
    document.querySelectorAll("#dateChips .chip").forEach(c => c.setAttribute("aria-pressed", "false"));
}

/** Atajos para no pelear con el selector de fecha en pasos cotidianos. */
function initDateChips() {
    const wrap = document.getElementById("dateChips");
    if (!wrap) return;
    const at = (days, hour) => {
        const d = new Date();
        d.setDate(d.getDate() + days);
        d.setHours(hour, 0, 0, 0);
        return d;
    };
    const daysToSaturday = () => ((6 - new Date().getDay() + 7) % 7) || 7;
    const options = [
        { label: "Hoy, 7 p. m.", get: () => at(0, 19), show: () => new Date().getHours() < 18 },
        { label: "Mañana, 10 a. m.", get: () => at(1, 10) },
        { label: "Sábado, 11 a. m.", get: () => at(daysToSaturday(), 11) },
        { label: "En una semana", get: () => at(7, 10) }
    ];
    options.filter(o => !o.show || o.show()).forEach(o => {
        const chip = document.createElement("button");
        chip.type = "button";
        chip.className = "chip";
        chip.textContent = o.label;
        chip.setAttribute("aria-pressed", "false");
        chip.addEventListener("click", () => {
            el.actionDate.value = toLocalInputValue(o.get());
            wrap.querySelectorAll(".chip").forEach(c => c.setAttribute("aria-pressed", String(c === chip)));
            syncAutoSmart();
        });
        wrap.appendChild(chip);
    });
    el.actionDate.addEventListener("input", () => {
        wrap.querySelectorAll(".chip").forEach(c => c.setAttribute("aria-pressed", "false"));
        syncAutoSmart();
    });
}

function initQuickFill() {
    el.actionValue.addEventListener("change", () => { syncFromValue(); syncAutoSmart(); });
    el.actionArea.addEventListener("change", () => { areaChosenByHand = true; });
    document.getElementById("pathGoToValues")?.addEventListener("click", () => goToTab("values"));
}

/** Muestra la definición del valor elegido y propone su área. */
function syncFromValue() {
    const value = getActiveValues().find(v => v.name === el.actionValue.value);
    const hint = document.getElementById("valueHint");
    if (hint) hint.textContent = value ? value.def : "";
    if (value && !areaChosenByHand) el.actionArea.value = getDomainOf(value);
}

/** Valor y fecha ya responden a M y T: se marcan solos salvo decisión manual. */
function syncAutoSmart() {
    const set = (id, checked) => {
        const box = document.getElementById(id);
        if (box && !smartTouched.has(id)) box.checked = checked;
    };
    set("smartMeaningful", !!el.actionValue.value);
    set("smartTimebound", !!el.actionDate.value);
    updateSmartSummary();
}

/** Prepara el formulario desde otra ventana (p. ej. la reflexión de Hojas). */
export function prefillAction(text) {
    goToTab("path");
    el.actionDesc.value = text;
    el.actionDesc.focus({ preventScroll: true });
}

export function renderActionValueOptions() {
    const select = el.actionValue;
    if (!select) return;
    const previous = select.value;
    select.innerHTML = "";
    const values = getActiveValues();
    const goBtn = document.getElementById("pathGoToValues");
    if (goBtn) goBtn.hidden = values.length > 0;
    select.hidden = values.length === 0;
    values.forEach(v => {
        const opt = document.createElement("option");
        opt.value = v.name;
        opt.textContent = v.name;
        select.appendChild(opt);
    });
    // Reordenar o sumar valores no debe cambiar lo que ya estaba elegido.
    if (values.some(v => v.name === previous)) select.value = previous;
    syncFromValue();
    syncAutoSmart();
}

function commitmentRows(action) {
    const rows = [
        ["Haré", action.title],
        ["Por mi valor de", action.value],
        ["Área", AREA_LABELS[action.area] || action.area],
        ["Cuándo", formatDateText(action.date)]
    ];
    (action.internal || []).forEach(b => rows.push(["Si aparece", `${b.text} → ${b.skill}`]));
    (action.external || []).forEach(b => rows.push(["Si pasa", `${b.text} → ${b.plan}`]));
    return rows;
}

function showCommitmentPanel(action) {
    const panel = document.getElementById("commitmentPanel");
    const summary = document.getElementById("commitmentSummary");
    const status = document.getElementById("commitmentStatus");
    if (!panel || !summary || !status) return;

    const isPast = new Date(action.date) < new Date();
    summary.innerHTML = `<dl>${commitmentRows(action).map(([k, v]) => `<div><dt>${k}</dt><dd>${escapeHTML(v)}</dd></div>`).join("")}</dl>${
        isPast ? "<p class=\"hint\">Esa fecha ya pasó. Puedes cambiarla arriba o guardarlo como registro.</p>" : ""}`;
    status.textContent = "Por confirmar";
    panel.hidden = false;
}

function declareCommitment() {
    if (!pendingAction) {
        toast("Primero revisa un paso");
        return;
    }

    const action = pendingAction;
    committedActions.push(action);
    saveActions();
    localStorage.removeItem("vv_pending_action_v1");
    pendingAction = null;
    document.getElementById("commitmentPanel").hidden = true;
    resetForm();

    toast("Paso guardado en tu Sendero");
    if (isSoundEnabled()) SoundFX.success();
    CompassAvatar.speak("Anotado. Lo pequeño también cuenta.", "happy");

    const row = el.actionsList?.querySelector(`[data-id="${action.id}"]`);
    row?.classList.add("just-added");
    row?.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "center" });
}

function saveActions() {
    localStorage.setItem(LS.actions, JSON.stringify(committedActions));
    renderActionsList();
    updateAchievements(committedActions);
    emitDataChange();
}

function shareCommitment() {
    if (!pendingAction) return;
    const summary = commitmentRows(pendingAction).map(([k, v]) => `${k}: ${v}`).join("\n");
    if (navigator.share) {
        navigator.share({
            title: "Mi Compromiso — Valores del Valle",
            text: summary
        }).catch((err) => {
            // Cerrar el menú de compartir no es un error: no copiar nada a espaldas de la persona.
            if (err?.name !== "AbortError") fallbackShare(summary);
        });
    } else {
        fallbackShare(summary);
    }
}

function fallbackShare(text) {
    copyToClipboard(text).then(ok => {
        if (ok) {
            toast("Resumen copiado al portapapeles");
        } else {
            showCopyFallbackModal("Compartir compromiso", text);
        }
    });
}

function renderBarriersSummary() {
    const total = internalBarriers.length + externalBarriers.length;
    const summary = document.getElementById("barriersSummary");
    if (summary) summary.textContent = total === 0 ? "Sin obstáculos" : `${total} ${total === 1 ? "anotado" : "anotados"}`;
}

function renderInternalBarriers() {
    const list = el.internalList;
    if (!list) return;
    list.innerHTML = "";
    internalBarriers.forEach((b, i) => {
        const li = document.createElement("li");
        li.className = "barrier-item";
        li.innerHTML = `<span>${escapeHTML(b.text)} <small>(${escapeHTML(b.skill)})</small></span><button type="button" class="mini-btn" title="Quitar obstáculo" aria-label="Quitar obstáculo">✕</button>`;
        li.querySelector("button").addEventListener("click", () => {
            internalBarriers.splice(i, 1);
            renderInternalBarriers();
        });
        list.appendChild(li);
    });
    renderBarriersSummary();
}

function renderExternalBarriers() {
    const list = el.externalList;
    if (!list) return;
    list.innerHTML = "";
    externalBarriers.forEach((b, i) => {
        const li = document.createElement("li");
        li.className = "barrier-item";
        li.innerHTML = `<span>${escapeHTML(b.text)} <small>→ ${escapeHTML(b.plan)}</small></span><button type="button" class="mini-btn" title="Quitar obstáculo" aria-label="Quitar obstáculo">✕</button>`;
        li.querySelector("button").addEventListener("click", () => {
            externalBarriers.splice(i, 1);
            renderExternalBarriers();
        });
        list.appendChild(li);
    });
    renderBarriersSummary();
}

export function renderActionsList() {
    const list = el.actionsList;
    if (!list) return;
    list.innerHTML = "";

    const doneCount = committedActions.filter(a => a.done).length;
    const counter = document.getElementById("actionsCounter");
    if (counter) counter.textContent = committedActions.length ? `${doneCount} de ${committedActions.length} hechos` : "";

    if (committedActions.length === 0) {
        const li = document.createElement("li");
        li.className = "empty-state-item";
        li.innerHTML = `${emptyScene("path")}<p>Tu Sendero empieza con un solo paso. El de arriba puede durar cinco minutos.</p>`;
        list.appendChild(li);
        return;
    }

    // Primero lo pendiente, por fecha; lo hecho queda al final como recorrido.
    const time = a => new Date(a.date).getTime() || Infinity;
    const sorted = [...committedActions].sort((a, b) => (a.done - b.done) || (a.done ? time(b) - time(a) : time(a) - time(b)));

    sorted.forEach(a => {
        const li = document.createElement("li");
        const hasDate = a.date && !isNaN(new Date(a.date)) && /[-/]/.test(a.date);
        const isOverdue = hasDate && !a.done && new Date(a.date) < new Date();
        li.className = `action-item path-item${a.done ? " done" : ""}${isOverdue ? " overdue" : ""}`;
        li.dataset.id = a.id;
        const areaText = AREA_LABELS[a.area] || a.area;
        const plans = [
            ...(a.internal || []).map(b => `${b.text} → ${b.skill}`),
            ...(a.external || []).map(b => `${b.text} → ${b.plan}`)
        ];
        const toggleLabel = a.done ? "Marcar como pendiente" : "Marcar como realizada";

        li.innerHTML = `
        <button type="button" class="check-btn toggle-action" title="${toggleLabel}" aria-label="${toggleLabel}: ${escapeHTML(a.title)}" aria-pressed="${!!a.done}">${renderIcon("check", { size: 16 })}</button>
        <div class="path-item-body">
          <strong>${escapeHTML(a.title)}</strong>
          <p class="hint">${escapeHTML(a.value)} · ${escapeHTML(areaText)}<br>${escapeHTML(formatDateText(a.date))}${isOverdue ? " · <span class=\"overdue-tag\">quedó pendiente</span>" : ""}</p>
          ${plans.length ? `<details class="path-plans"><summary>Si algo se atraviesa (${plans.length})</summary><ul>${plans.map(p => `<li>${escapeHTML(p)}</li>`).join("")}</ul></details>` : ""}
        </div>
        <div class="path-item-actions">
          ${a.done ? "" : `<button type="button" class="mini-btn reschedule" title="Cambiar fecha" aria-label="Cambiar fecha">${renderIcon("clock", { size: 16 })}</button>`}
          ${hasDate && !a.done ? `<button type="button" class="mini-btn download-ics" title="Añadir a mi calendario (.ics)" aria-label="Añadir a mi calendario">${renderIcon("calendar", { size: 16 })}</button>` : ""}
          <button type="button" class="mini-btn remove-action" title="Eliminar acción" aria-label="Eliminar acción">${renderIcon("trash", { size: 16 })}</button>
        </div>
      `;
        li.querySelector(".download-ics")?.addEventListener("click", () => downloadIcs(a));
        li.querySelector(".reschedule")?.addEventListener("click", async () => {
            const value = await showPromptModal("¿Para cuándo lo movemos?", hasDate ? a.date : "", { type: "datetime-local", okText: "Mover" });
            if (!value) return;
            a.date = value;
            saveActions();
            toast(`Movido a ${formatDateText(value)}`);
        });
        li.querySelector(".toggle-action").addEventListener("click", () => {
            a.done = !a.done;
            saveActions();
            const again = el.actionsList.querySelector(`[data-id="${a.id}"]`);
            again?.querySelector(".toggle-action")?.focus({ preventScroll: true });
            if (a.done) {
                again?.classList.add("just-done");
                if (isSoundEnabled()) SoundFX.success();
                toast(`Un paso hacia ${a.value}`, { actionLabel: "Deshacer", onAction: () => { a.done = false; saveActions(); } });
            }
        });
        li.querySelector(".remove-action").addEventListener("click", async () => {
            const ok = await showConfirmModal("¿Eliminar este paso?", `«${a.title}» y sus obstáculos se borrarán de tu Sendero.`);
            if (!ok) return;
            committedActions = committedActions.filter(x => x !== a);
            saveActions();
            toast("Paso eliminado");
        });
        list.appendChild(li);
    });
}

/** Refleja en memoria y pantalla el nuevo nombre de un valor propio. */
export function syncActionValueRename(oldName, newName) {
    const affected = committedActions.filter(a => a.value === oldName);
    if (affected.length === 0) return;
    affected.forEach(a => { a.value = newName; });
    saveActions();
}

function escapeICS(text) {
    return String(text || "")
        .replace(/\\/g, "\\\\")
        .replace(/;/g, "\\;")
        .replace(/,/g, "\\,")
        .replace(/\n/g, "\\n");
}

function downloadIcs(a) {
    const areaText = AREA_LABELS[a.area] || a.area;
    const start = new Date(a.date);
    const end = new Date(start.getTime() + 30 * 60 * 1000); // 30 mins
    
    const formatICSDate = (date) => {
        return date.toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
    };

    const title = escapeICS(`Compromiso: ${a.title}`);
    const desc = escapeICS(`Compromiso de valores.\nValor: ${a.value}\nÁrea: ${areaText}\n\nCreado en Valores del Valle.`);
    
    const icsContent = [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//Valores del Valle//ES",
        "BEGIN:VEVENT",
        `UID:${a.id}@valoresdelvalle.com`,
        `DTSTAMP:${formatICSDate(new Date())}`,
        `DTSTART:${formatICSDate(start)}`,
        `DTEND:${formatICSDate(end)}`,
        `SUMMARY:${title}`,
        `DESCRIPTION:${desc}`,
        "END:VEVENT",
        "END:VCALENDAR"
    ].join("\r\n");

    const blob = new Blob([icsContent], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `compromiso_${a.id}.ics`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast("Recordatorio .ics descargado");
}

const SKILL_HINTS = {
    "Defusión": "nota «estoy teniendo el pensamiento de que…».",
    "Expansión": "ubica la sensación en el cuerpo y respira alrededor de ella.",
    "Aceptación": "déjala estar mientras das el paso.",
    "Contacto con valores": "recuerda para quién o para qué lo haces.",
    "Autocompasión": "háblate como a alguien que quieres."
};

const SKILL_RULES = [
    ["Expansión", ["ansiedad", "ansios", "nervio", "angustia", "tension", "panico", "enojo", "ira", "rabia"]],
    ["Aceptación", ["miedo", "temor", "estres", "dolor", "incomod", "verguenza", "pena"]],
    ["Contacto con valores", ["pereza", "flojera", "ganas", "desgano", "cansancio", "motivacion", "aburr", "posterg", "procrastin"]],
    ["Autocompasión", ["tristeza", "triste", "culpa", "fracas", "soledad", "sola", "solo me"]],
    ["Defusión", ["critica", "no puedo", "no sirvo", "suficiente", "van a", "pienso", "pensamiento", "tonteria"]]
];

function suggestMindfulnessSkill(text) {
    const t = normalizeText(text);
    return SKILL_RULES.find(([, words]) => words.some(w => t.includes(w)))?.[0] || "Defusión";
}
