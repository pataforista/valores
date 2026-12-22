"use strict";

export const LS = {
    values: "vv_myValues_v1",
    customValues: "vv_custom_values_v1",
    bullseye: "vv_bullseye_v1",
    bullseyeHistory: "vv_bullseye_history_v1",
    theme: "vv_theme_v1",
    actions: "vv_actions_v1",
    seenIntro: "vv_seenIntro_v1",
    seenInfoCard: "vv_seenInfo_v1",
    sound: "vv_sound_enabled",
    notificationConfig: "vv_notification_config_v1",
    lastBullseyeUpdate: "vv_last_bullseye_update_v1",
    achievements: "vv_achievements_v1",
    totalActionsDone: "vv_total_actions_done_v1",
    seenOnboarding: "vv_seen_onboarding_v1",
    leavesGrounding: "vv_hojas_grounding_v1",
    exposureItems: "vv_exposure_items_v1",
    exposureLog: "vv_exposure_log_v1",
    exposureMetaphor: "vv_exposure_metaphor_v1",
    exposureLastValue: "vv_exposure_last_value_v1",
    leavesLog: "vv_hojas_log_v1"
};

/** Identidad cromática de cada área: la misma en mazo, Diana e historial.
 *  Pares validados para daltonismo y contraste sobre la superficie de cada tema. */
export const AREA_COLORS = {
    light: { work: "#2F74B5", rel: "#C9562A", growth: "#1F9A6E", leisure: "#8A5FD0" },
    dark: { work: "#4C93DB", rel: "#E07A4B", growth: "#2FA883", leisure: "#9A82E0" }
};

export function prefersReducedMotion() {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function goToTab(slug) {
    document.getElementById(`tab-${slug}`)?.click();
}

// Aviso interno de que cambió algo guardado (valores, diana, acciones).
const DATA_EVENT = "vv:datachange";
export function emitDataChange() {
    document.dispatchEvent(new CustomEvent(DATA_EVENT));
}
export function onDataChange(fn) {
    document.addEventListener(DATA_EVENT, fn);
}

/** Fecha local en el formato que espera <input type="datetime-local">. */
export function toLocalInputValue(date) {
    const pad = n => String(n).padStart(2, "0");
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** Minúsculas y sin acentos, para buscar y comparar texto. */
export function normalizeText(text) {
    return String(text || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

export const AREA_LABELS = {
    work: "Trabajo / Educación",
    rel: "Relaciones",
    growth: "Crecimiento / Salud",
    leisure: "Ocio / Tiempo libre"
};

export function safeJSONParse(text, fallback) {
    try {
        if (!text) return fallback;
        const parsed = JSON.parse(text);
        // Si el dato guardado no tiene la forma esperada (p. ej. un objeto donde
        // se espera una lista), usar el valor por defecto en vez de romper la carga.
        if (Array.isArray(fallback) && !Array.isArray(parsed)) return fallback;
        if (fallback && typeof fallback === "object" && !Array.isArray(fallback)
            && (parsed === null || typeof parsed !== "object" || Array.isArray(parsed))) return fallback;
        return parsed;
    } catch {
        return fallback;
    }
}

let toastTimer = null;

/**
 * Aviso breve. Con `actionLabel` y `onAction` añade un botón (p. ej. "Deshacer")
 * y permanece más tiempo para que dé tiempo a usarlo.
 */
export function toast(msg, { actionLabel, onAction } = {}) {
    const el = document.getElementById("toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.toggle("has-action", !!onAction);
    if (onAction) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "toast-action";
        btn.textContent = actionLabel;
        btn.addEventListener("click", () => {
            el.classList.remove("show", "has-action");
            btn.remove();
            onAction();
        }, { once: true });
        el.appendChild(btn);
    }
    el.classList.add("show");
    if (toastTimer) clearTimeout(toastTimer);
    const duration = onAction ? 6000 : Math.min(Math.max(1600, msg.length * 50), 4000);
    toastTimer = setTimeout(() => {
        el.classList.remove("show", "has-action");
        el.querySelector(".toast-action")?.remove();
        toastTimer = null;
    }, duration);
}

export function debounce(func, wait) {
    let timeout;
    return function (...args) {
        clearTimeout(timeout);
        timeout = setTimeout(() => func.apply(this, args), wait);
    };
}

export function formatDateText(d) {
    if (!d) return "No definida";
    const parsed = new Date(d);
    // Si es una fecha válida y parece ser un formato ISO o numérico, la localizamos
    if (!isNaN(parsed) && (d.includes("-") || d.includes("/"))) {
        try {
            return parsed.toLocaleString("es-MX", { dateStyle: "short", timeStyle: "short" });
        } catch {
            return d;
        }
    }
    // Si es un texto libre ("en dos semanas", "mañana"), lo devolvemos tal cual
    return d;
}

export function showPromptModal(title, defaultValue = "", { type = "text", okText = "Aceptar" } = {}) {
    return new Promise((resolve) => {
        const opener = document.activeElement;
        const modal = document.createElement("div");
        modal.className = "carousel-modal";
        modal.setAttribute("role", "dialog");
        modal.setAttribute("aria-modal", "true");
        modal.style.cssText = `
            display: flex;
            opacity: 1;
            pointer-events: auto;
            z-index: 9999;
        `;
        modal.innerHTML = `
            <div class="carousel-wrap" style="text-align: left; padding: 24px; max-width: 420px; width: 90%;">
                <h3 style="color: var(--primary); margin-top: 0; margin-bottom: 12px;"></h3>
                <input type="${type}" id="promptInput" style="width: 100%; box-sizing: border-box; padding: 10px; margin-bottom: 16px; border: 1px solid var(--ring); border-radius: 8px; background: var(--bg); color: var(--text); font-family: inherit; font-size: 0.95rem;" />
                <div class="inline-actions" style="display: flex; justify-content: flex-end; gap: 8px;">
                    <button class="btn" id="promptCancel">Cancelar</button>
                    <button class="btn primary" id="promptConfirm">${escapeHTML(okText)}</button>
                </div>
            </div>
        `;
        modal.querySelector("h3").textContent = title;
        const input = modal.querySelector("#promptInput");
        input.value = defaultValue;
        input.setAttribute("aria-label", title);

        document.body.appendChild(modal);
        input.focus();
        if (type === "text") input.select();

        const cleanup = (value) => {
            modal.remove();
            opener?.focus?.();
            resolve(value);
        };

        modal.querySelector("#promptConfirm").addEventListener("click", () => {
            cleanup(input.value.trim());
        });

        modal.querySelector("#promptCancel").addEventListener("click", () => {
            cleanup(null);
        });

        input.addEventListener("keydown", (e) => {
            if (e.key === "Enter") {
                e.preventDefault();
                cleanup(input.value.trim());
            }
        });

        attachModalKeyboard(modal, () => cleanup(null));
    });
}

export function showConfirmModal(title, text, options = {}) {
    return new Promise((resolve) => {
        const opener = document.activeElement;
        let okText = "Eliminar";
        let cancelText = "Cancelar";
        let isDanger = true;
        if (typeof options === "object") {
            if (options.okText !== undefined) okText = options.okText;
            if (options.cancelText !== undefined) cancelText = options.cancelText;
            if (options.isDanger !== undefined) isDanger = options.isDanger;
        }

        const modal = document.createElement("div");
        modal.className = "carousel-modal";
        modal.setAttribute("role", "dialog");
        modal.setAttribute("aria-modal", "true");
        modal.style.cssText = `
            display: flex;
            opacity: 1;
            pointer-events: auto;
            z-index: 9999;
        `;
        modal.innerHTML = `
            <div class="carousel-wrap" style="text-align: left; padding: 24px; max-width: 440px; width: 90%;">
                <h3 style="color: var(--primary); margin-top: 0; margin-bottom: 12px;"></h3>
                <p style="margin-bottom: 20px; color: var(--muted); font-size: 0.95rem; line-height: 1.5;"></p>
                <div class="inline-actions" style="display: flex; justify-content: flex-end; gap: 8px;">
                    <button class="btn" id="confirmCancel">${escapeHTML(cancelText)}</button>
                    <button class="btn ${isDanger ? "danger" : "primary"}" id="confirmOk">${escapeHTML(okText)}</button>
                </div>
            </div>
        `;
        modal.querySelector("h3").textContent = title;
        modal.querySelector("p").textContent = text;

        document.body.appendChild(modal);
        
        const cancelBtn = modal.querySelector("#confirmCancel");
        cancelBtn.focus();

        const cleanup = (value) => {
            modal.remove();
            opener?.focus?.();
            resolve(value);
        };

        modal.querySelector("#confirmOk").addEventListener("click", () => {
            cleanup(true);
        });

        cancelBtn.addEventListener("click", () => {
            cleanup(false);
        });

        attachModalKeyboard(modal, () => cleanup(false));
    });
}

export function showCopyFallbackModal(title, text) {
    return new Promise((resolve) => {
        const modal = document.createElement("div");
        modal.className = "carousel-modal";
        modal.setAttribute("role", "dialog");
        modal.setAttribute("aria-modal", "true");
        modal.style.cssText = `
            display: flex;
            opacity: 1;
            pointer-events: auto;
            z-index: 9999;
        `;
        modal.innerHTML = `
            <div class="carousel-wrap" style="text-align: left; padding: 24px; max-width: 500px; width: 92%;">
                <h3 style="color: var(--primary); margin-top: 0; margin-bottom: 12px;"></h3>
                <p style="margin-bottom: 12px; color: var(--muted); font-size: 0.9rem;">El copiado automático no está disponible en este navegador. Puedes copiar el texto seleccionado manualmente (Ctrl+C o Cmd+C):</p>
                <textarea id="copyFallbackArea" rows="6" readonly style="width: 100%; box-sizing: border-box; padding: 10px; margin-bottom: 16px; border: 1px solid var(--ring); border-radius: 8px; background: var(--bg); color: var(--text); font-family: monospace; font-size: 0.85rem; resize: vertical;"></textarea>
                <div class="inline-actions" style="display: flex; justify-content: flex-end; gap: 8px;">
                    <button class="btn primary" id="copyFallbackClose">Cerrar</button>
                </div>
            </div>
        `;
        modal.querySelector("h3").textContent = title;
        const textarea = modal.querySelector("#copyFallbackArea");
        textarea.value = text;

        document.body.appendChild(modal);
        textarea.focus();
        textarea.select();

        const cleanup = () => {
            modal.remove();
            resolve();
        };

        modal.querySelector("#copyFallbackClose").addEventListener("click", cleanup);
        attachModalKeyboard(modal, cleanup);
    });
}


export function escapeHTML(str) {
    return String(str)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#039;");
}

export function copyToClipboard(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
        return navigator.clipboard.writeText(text).then(() => true).catch(() => false);
    }
    return Promise.resolve(false);
}

// Closes the modal on Escape and keeps Tab focus cycling within it.
export function attachModalKeyboard(modal, onClose) {
    if (!modal) return;
    modal.addEventListener("keydown", (e) => {
        if (e.key === "Escape") {
            e.preventDefault();
            onClose?.();
            return;
        }
        if (e.key !== "Tab") return;
        const focusables = Array.from(modal.querySelectorAll(
            'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )).filter(el => el.offsetParent !== null);
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
            e.preventDefault();
            last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
            e.preventDefault();
            first.focus();
        }
    });
}
