"use strict";

import { LS, toast, safeJSONParse, attachModalKeyboard, showConfirmModal, prefersReducedMotion } from "./utils.js";
import { SoundFX, toggleSound, isSoundEnabled } from "./audio.js";
import { initBullseye, refreshChart } from "./bullseye.js";
import { CompassAvatar } from "./avatar.js";
import { initValuesModule } from "./ui_values.js";
import { initSosModule, clearAllTimers } from "./sos.js";
import { initPathModule } from "./ui_path.js";
import { initExposureModule } from "./exposure.js";
import { runExport } from "./export.js";
import { initNotifications } from "./notifications.js";
import { initAchievements } from "./achievements.js";
import { initOfflineIndicator } from "./offlineIndicator.js";
import { initOnboarding, showOnboarding } from "./onboarding.js";
import { initGlossaryButton } from "./glossary.js";
import { initLeavesModule } from "./leaves.js";
import { initGuide, showGuide } from "./guide.js";

import { el } from "./dom.js";

function init() {
    console.log("[INIT] Iniciando carga de la aplicación...");
    const runSafe = (name, fn) => {
        try {
            console.log(`[INIT] Cargando ${name}...`);
            fn();
        } catch (err) {
            console.error(`[INIT] Error en ${name}:`, err);
        }
    };

    runSafe("GSAP Fallback", ensureGsapFallback);
    runSafe("Tabs", initTabs);
    runSafe("Theme", initTheme);
    // Audio context is initialized lazily inside audio.js to respect user-gesture policies
    runSafe("Sound Toggle", initSoundToggle);
    
    runSafe("Compass Avatar", () => CompassAvatar.init());
    runSafe("Values Module", initValuesModule);
    runSafe("Diana", initBullseye);
    runSafe("Path Module", initPathModule);
    runSafe("Exposure Module", initExposureModule);
    runSafe("SOS Module", initSosModule);
    runSafe("Reset All", initResetAll);
    runSafe("Export Module", initExport);
    runSafe("Backup System", initBackupSystem);
    runSafe("Install Prompt", initInstallPrompt);
    runSafe("Intro Module", initIntro);
    runSafe("Info Card", initInfoCard);
    runSafe("Header Menu", initHeaderMenu);
    runSafe("Header Auto-hide", initHeaderAutoHide);
    runSafe("Service Worker Registration", registerSW);
    runSafe("Notifications", initNotifications);
    runSafe("Achievements", initAchievements);
    runSafe("Offline Indicator", initOfflineIndicator);
    runSafe("Onboarding", initOnboarding);
    runSafe("Glossary Button", initGlossaryButton);
    runSafe("Leaves Module", initLeavesModule);
    runSafe("Guide", initGuide);
    console.log("[INIT] Aplicación cargada exitosamente.");
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
} else {
    init();
}

function initHeaderMenu() {
    const toggleBtn = el.menuToggleBtn;
    const menu = el.secondaryMenu;

    if (!toggleBtn || !menu) return;

    const showMenu = () => {
        menu.classList.add("active");
        toggleBtn.closest("header")?.classList.add("menu-open");
        toggleBtn.setAttribute("aria-expanded", "true");
        const firstItem = menu.querySelector(".menu-item");
        firstItem?.focus();
    };

    const hideMenu = () => {
        menu.classList.remove("active");
        toggleBtn.closest("header")?.classList.remove("menu-open");
        toggleBtn.setAttribute("aria-expanded", "false");
    };

    const toggleMenu = (e) => {
        e.stopPropagation();
        const isOpen = menu.classList.contains("active");
        if (isOpen) {
            hideMenu();
        } else {
            showMenu();
        }
    };

    toggleBtn.addEventListener("click", toggleMenu);

    document.addEventListener("click", (e) => {
        if (!menu.contains(e.target) && !toggleBtn.contains(e.target)) {
            hideMenu();
        }
    });

    document.addEventListener("keydown", (e) => {
        if (e.key === "Escape") {
            if (!menu.classList.contains("active")) return;
            hideMenu();
            toggleBtn.focus();
        }
    });

    // role="menu": las flechas recorren las opciones.
    menu.addEventListener("keydown", (e) => {
        const items = [...menu.querySelectorAll(".menu-item")];
        const i = items.indexOf(document.activeElement);
        const to = { ArrowDown: (i + 1) % items.length, ArrowUp: (i - 1 + items.length) % items.length, Home: 0, End: items.length - 1 }[e.key];
        if (to === undefined) {
            if (e.key === "Tab") hideMenu();
            return;
        }
        e.preventDefault();
        items[to].focus();
    });

    menu.addEventListener("click", (e) => {
        if (e.target.classList.contains("menu-item") || e.target.closest(".menu-item")) {
            hideMenu();
        }
    });
}

// En móvil la cabecera se repliega al bajar y vuelve al subir: libera ~50 px
// de pantalla en todas las vistas. Solo actúa por debajo de 560 px (el CSS
// ignora la clase en anchos mayores) y nunca con el menú abierto.
function initHeaderAutoHide() {
    const header = document.querySelector("header");
    if (!header) return;
    let lastY = window.scrollY;
    let ticking = false;
    const update = () => {
        ticking = false;
        const y = window.scrollY;
        const delta = y - lastY;
        if (Math.abs(delta) < 6) return;
        const hide = delta > 0 && y > 80 && !header.classList.contains("menu-open");
        header.classList.toggle("header-hidden", hide);
        lastY = y;
    };
    window.addEventListener("scroll", () => {
        if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }, { passive: true });
    // Si el foco del teclado entra en la cabecera, se muestra.
    header.addEventListener("focusin", () => header.classList.remove("header-hidden"));
}

// Si GSAP no llegó a cargar (red, bloqueo, etc.), define un sustituto sin
// animaciones para que las decenas de llamadas a `gsap.*` no lancen errores y
// la app siga siendo usable. Respeta los callbacks onStart/onComplete.
function ensureGsapFallback() {
    if (window.gsap) return;

    const fire = (vars) => {
        try { vars?.onStart?.(); } catch { /* noop */ }
        try { vars?.onComplete?.(); } catch { /* noop */ }
    };

    const api = {
        to: (_t, vars) => { fire(vars); return api; },
        from: (_t, vars) => { fire(vars); return api; },
        fromTo: (_t, _from, vars) => { fire(vars); return api; },
        set: () => api,
        killTweensOf: () => { },
        timeline: (vars) => {
            const t = { to: () => t, from: () => t, fromTo: () => t, set: () => t };
            fire(vars);
            return t;
        }
    };

    window.gsap = api;
}

function initInfoCard() {
    const modal = document.getElementById("appInfoModal");
    const showBtn = document.getElementById("showInfoModalBtn");
    const hideBtn = document.getElementById("hideInfoModalBtn");

    if (!modal) return;

    let infoOpener = null;

    const showModal = () => {
        infoOpener = document.activeElement;
        modal.style.display = "flex";
        requestAnimationFrame(() => {
            modal.style.opacity = 1;
            modal.style.pointerEvents = "auto";
            hideBtn?.focus();
        });
    };

    const hideModal = () => {
        modal.style.opacity = 0;
        modal.style.pointerEvents = "none";
        setTimeout(() => modal.style.display = "none", 400);
        localStorage.setItem(LS.seenInfoCard, "true");
        infoOpener?.focus?.();
    };

    showBtn?.addEventListener("click", showModal);
    hideBtn?.addEventListener("click", hideModal);
    attachModalKeyboard(modal, hideModal);

    // Close on backdrop click
    modal.addEventListener("click", (e) => {
        if (e.target === modal) hideModal();
    });
}

function initBackupSystem() {
    el.manualSaveBtn?.addEventListener("click", async () => {
        const confirmed = await showConfirmModal(
            "Descargar Respaldo",
            "Este archivo se guardará en tu dispositivo. Guárdalo en un lugar seguro y evita compartirlo por medios no seguros.",
            { okText: "Descargar respaldo", cancelText: "Cancelar", isDanger: false }
        );
        if (!confirmed) return;

        const fullData = {
            values: safeJSONParse(localStorage.getItem(LS.values), []),
            customValues: safeJSONParse(localStorage.getItem(LS.customValues), []),
            bullseye: safeJSONParse(localStorage.getItem(LS.bullseye), {}),
            bullseyeHistory: safeJSONParse(localStorage.getItem(LS.bullseyeHistory), []),
            actions: safeJSONParse(localStorage.getItem(LS.actions), []),
            exposureItems: safeJSONParse(localStorage.getItem(LS.exposureItems), []),
            exposureLog: safeJSONParse(localStorage.getItem(LS.exposureLog), []),
            leavesLog: safeJSONParse(localStorage.getItem(LS.leavesLog), []),
            achievements: safeJSONParse(localStorage.getItem(LS.achievements), []),
            totalActionsDone: Number(localStorage.getItem(LS.totalActionsDone)) || 0,
            leavesGrounding: safeJSONParse(localStorage.getItem(LS.leavesGrounding), {}),
            notificationConfig: safeJSONParse(localStorage.getItem(LS.notificationConfig), null),
            exposureMetaphor: localStorage.getItem(LS.exposureMetaphor),
            theme: localStorage.getItem(LS.theme) || "light"
        };

        const blob = new Blob([JSON.stringify(fullData, null, 2)], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `Valores_Respaldo_${new Date().toISOString().split("T")[0]}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);

        toast("Respaldo descargado");
        if (isSoundEnabled()) SoundFX.approval();
    });

    const restoreBtn = document.getElementById("restoreBackupBtn");
    const restoreInput = document.getElementById("restoreBackupInput");

    restoreBtn?.addEventListener("click", () => {
        restoreInput?.click();
    });

    function validateBackup(data) {
        if (!data || typeof data !== "object") return false;

        let hasAnyValidKey = false;

        if (data.values !== undefined) {
            if (!Array.isArray(data.values)) return false;
            const isIdArray = data.values.every(v => typeof v === "number");
            if (!isIdArray) {
                // Fallback: formato antiguo de objetos completos
                for (const v of data.values) {
                    if (!v || typeof v.id !== "number") return false;
                }
            }
            hasAnyValidKey = true;
        }

        if (data.customValues !== undefined) {
            if (!Array.isArray(data.customValues)) return false;
            for (const v of data.customValues) {
                if (!v || typeof v.id !== "number" || typeof v.name !== "string" || typeof v.def !== "string") return false;
            }
            hasAnyValidKey = true;
        }

        if (data.bullseye !== undefined) {
            if (typeof data.bullseye !== "object" || data.bullseye === null) return false;
            const keys = ["work", "rel", "growth", "leisure"];
            for (const k of keys) {
                const val = data.bullseye[k];
                if (val !== undefined && (typeof val !== "number" || val < 0 || val > 100)) return false;
            }
            hasAnyValidKey = true;
        }

        if (data.bullseyeHistory !== undefined) {
            if (!Array.isArray(data.bullseyeHistory)) return false;
            for (const h of data.bullseyeHistory) {
                if (!h || typeof h.date !== "string" || typeof h.work !== "number" || typeof h.rel !== "number" || typeof h.growth !== "number" || typeof h.leisure !== "number") return false;
            }
            hasAnyValidKey = true;
        }

        if (data.actions !== undefined) {
            if (!Array.isArray(data.actions)) return false;
            for (const a of data.actions) {
                if (!a || typeof a.title !== "string" || typeof a.area !== "string" || typeof a.value !== "string") return false;
            }
            hasAnyValidKey = true;
        }

        for (const key of ["exposureItems", "exposureLog", "leavesLog"]) {
            if (data[key] !== undefined) {
                if (!Array.isArray(data[key])) return false;
                if (!data[key].every(x => x && typeof x === "object")) return false;
                hasAnyValidKey = true;
            }
        }

        if (data.achievements !== undefined && !Array.isArray(data.achievements)) return false;

        return hasAnyValidKey;
    }

    restoreInput?.addEventListener("change", (e) => {
        const file = e.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = async (event) => {
            e.target.value = "";
            try {
                const data = JSON.parse(event.target.result);
                if (validateBackup(data)) {
                    const confirmed = await showConfirmModal(
                        "Restaurar Respaldo",
                        "Lo que contiene el archivo reemplazará esos mismos datos en este dispositivo; lo que el archivo no incluya se conserva. ¿Deseas continuar?",
                        { okText: "Restaurar", cancelText: "Cancelar", isDanger: true }
                    );
                    if (!confirmed) return;
                    if (data.values) localStorage.setItem(LS.values, JSON.stringify(data.values));
                    if (data.exposureItems) localStorage.setItem(LS.exposureItems, JSON.stringify(data.exposureItems));
                    if (data.exposureLog) localStorage.setItem(LS.exposureLog, JSON.stringify(data.exposureLog));
                    if (data.leavesLog) localStorage.setItem(LS.leavesLog, JSON.stringify(data.leavesLog));
                    if (data.achievements) localStorage.setItem(LS.achievements, JSON.stringify(data.achievements));
                    if (typeof data.totalActionsDone === "number") localStorage.setItem(LS.totalActionsDone, String(data.totalActionsDone));
                    if (data.leavesGrounding && typeof data.leavesGrounding === "object") localStorage.setItem(LS.leavesGrounding, JSON.stringify(data.leavesGrounding));
                    if (data.notificationConfig && typeof data.notificationConfig === "object") localStorage.setItem(LS.notificationConfig, JSON.stringify(data.notificationConfig));
                    if (typeof data.exposureMetaphor === "string") localStorage.setItem(LS.exposureMetaphor, data.exposureMetaphor);
                    if (data.customValues) localStorage.setItem(LS.customValues, JSON.stringify(data.customValues));
                    if (data.bullseye) localStorage.setItem(LS.bullseye, JSON.stringify(data.bullseye));
                    if (data.bullseyeHistory) localStorage.setItem(LS.bullseyeHistory, JSON.stringify(data.bullseyeHistory));
                    if (data.actions) localStorage.setItem(LS.actions, JSON.stringify(data.actions));
                    if (data.theme) localStorage.setItem(LS.theme, data.theme);

                    toast("Respaldo restaurado");
                    if (isSoundEnabled()) SoundFX.approval();
                    setTimeout(() => {
                        window.location.reload();
                    }, 1000);
                } else {
                    toast("Formato inválido o dañado");
                }
            } catch (err) {
                console.error("Error parsing backup:", err);
                toast("Archivo corrupto");
            }
        };
        reader.readAsText(file);
    });
}

function initInstallPrompt() {
    let deferredPrompt;
    const installBtn = document.getElementById("installPwaBtn");

    window.addEventListener("beforeinstallprompt", (e) => {
        // Prevent Chrome 67 and earlier from automatically showing the prompt
        e.preventDefault();
        // Stash the event so it can be triggered later.
        deferredPrompt = e;
        // Update UI to notify the user they can add to home screen
        if (installBtn) installBtn.style.display = "inline-flex";
    });

    installBtn?.addEventListener("click", async () => {
        if (!deferredPrompt) return;
        // Show the install prompt
        deferredPrompt.prompt();
        // Wait for the user to respond to the prompt
        const { outcome } = await deferredPrompt.userChoice;
        if (outcome === "accepted") {
            installBtn.style.display = "none";
        }
        deferredPrompt = null;
    });

    window.addEventListener("appinstalled", () => {
        if (installBtn) installBtn.style.display = "none";
        deferredPrompt = null;
        toast("App instalada correctamente");
    });
}

function initIntro() {
    const helpBtn = document.getElementById("helpBtn");
    helpBtn?.addEventListener("click", () => {
        showGuide();
        showOnboarding();
    });
}

let waitingWorker = null;

function registerSW() {
    if ("serviceWorker" in navigator) {
        // Un cambio de controller solo debe recargar la página cuando reemplaza
        // a una versión anterior ya activa. En la primera visita no hay controller
        // previo: clients.claim() dispara "controllerchange" igualmente, y sin esta
        // marca la app se recargaría sola segundos después de abrirse por primera vez.
        const isRealUpdate = !!navigator.serviceWorker.controller;

        navigator.serviceWorker.register("./sw.js").then((reg) => {
            reg.addEventListener("updatefound", () => {
                const newWorker = reg.installing;
                if (!newWorker) return;
                newWorker.addEventListener("statechange", () => {
                    if (newWorker.state === "installed" && navigator.serviceWorker.controller) {
                        waitingWorker = newWorker;
                        showUpdateBanner(newWorker);
                    }
                });
            });
            // Check if there is already a waiting worker on page load
            if (reg.waiting && navigator.serviceWorker.controller) {
                waitingWorker = reg.waiting;
                showUpdateBanner(reg.waiting);
            }
        }).catch(() => { });

        // Listen for messages from the SW (e.g., activation of a new version)
        navigator.serviceWorker.addEventListener("message", (e) => {
            try {
                if (e.data && e.data.type === "SW_UPDATED") {
                    toast("Nueva versión disponible — recargando...");
                    // If a waiting worker exists, request it to skip waiting (defensive)
                    if (waitingWorker) {
                        waitingWorker.postMessage({ type: "SKIP_WAITING" });
                    } else if (navigator.serviceWorker.controller) {
                        navigator.serviceWorker.controller.postMessage({ type: "SKIP_WAITING" });
                    }
                }
            } catch { /* noop */ }
        });

        let refreshing = false;
        navigator.serviceWorker.addEventListener("controllerchange", () => {
            if (!isRealUpdate) return;
            if (!refreshing) {
                refreshing = true;
                window.location.reload();
            }
        });
    }

    // Offline / Online Status
    window.addEventListener("online", () => toast("Conexión recuperada"));
    window.addEventListener("offline", () => toast("Navegando sin conexión"));

    window.addEventListener("beforeunload", () => {
        clearAllTimers();
    });
}

function showUpdateBanner(worker) {
    let banner = document.getElementById("swUpdateBanner");
    if (!banner) {
        banner = document.createElement("div");
        banner.id = "swUpdateBanner";
        banner.className = "sw-update-banner";
        document.body.appendChild(banner);
    }
    banner.innerHTML = `
        <div style="font-weight:bold; color:var(--text); font-size:0.9rem;">Nueva versión disponible</div>
        <div class="hint" style="margin:0; font-size:0.8rem;">Se han aplicado mejoras para tu experiencia.</div>
        <button class="btn primary" id="swUpdateBtn" style="padding:8px 16px; font-size:0.85rem;">Actualizar y recargar</button>
    `;
    
    document.getElementById("swUpdateBtn")?.addEventListener("click", () => {
        (waitingWorker || worker).postMessage({ type: "SKIP_WAITING" });
        banner.remove();
    });
}

function initTabs() {
    const tabs = [el.tabValues, el.tabBull, el.tabPath, el.tabLeaves, el.tabExposure, el.tabSos];
    const views = [el.viewValues, el.viewBull, el.viewPath, el.viewLeaves, el.viewExposure, el.viewSos];

    // Navegación más fluida (antes: la vista nueva heredaba la posición de
    // desplazamiento de la anterior, corrían dos animaciones a la vez con
    // escala y el botón "atrás" del teléfono cerraba la app).
    const slugs = tabs.map(t => t?.id.replace("tab-", ""));
    const scrollMemory = new Map();
    // La posición la gestiona scrollMemory; el navegador no debe imponer la suya.
    if ("scrollRestoration" in history) history.scrollRestoration = "manual";
    let current = Math.max(0, tabs.findIndex(t => t?.classList.contains("active")));

    const centerTab = (tab) => {
        const bar = tab?.parentElement;
        if (!bar || bar.scrollWidth <= bar.clientWidth) return;
        // Solo desplaza la barra horizontalmente: scrollIntoView movía también la página.
        bar.scrollTo({ left: tab.offsetLeft - (bar.clientWidth - tab.offsetWidth) / 2, behavior: "smooth" });
    };

    const activateTab = (i, { setFocus = false, fromHistory = false } = {}) => {
        if (i < 0 || i >= tabs.length) return;
        // Tocar la pestaña activa: subir al inicio de la vista, sin re-animarla.
        if (i === current && views[i]?.classList.contains("active")) {
            if (!fromHistory) window.scrollTo({ top: 0, behavior: "smooth" });
            return;
        }
        scrollMemory.set(current, window.scrollY);
        const prev = views[current];
        const direction = i > current ? 1 : -1;

        tabs.forEach((t, j) => {
            if (!t) return;
            const selected = j === i;
            t.classList.toggle("active", selected);
            t.setAttribute("aria-selected", selected ? "true" : "false");
            t.tabIndex = selected ? 0 : -1;
        });
        if (prev) gsap.killTweensOf(prev);
        views.forEach((v, j) => v?.classList.toggle("active", j === i));
        current = i;
        if (setFocus) tabs[i]?.focus({ preventScroll: true });
        centerTab(tabs[i]);

        // Cada vista recuerda dónde la dejaste; la primera visita empieza arriba.
        window.scrollTo({ top: scrollMemory.get(i) ?? 0, behavior: "instant" });
        document.querySelector("header")?.classList.remove("header-hidden");

        if (!fromHistory && slugs[i]) {
            history.pushState({ tab: slugs[i] }, "", `#${slugs[i]}`);
        }

        // En SOS la Brújula se retira para no distraer (igual que la galaxia se pausa).
        document.body.classList.toggle("in-sos", views[i]?.id === "view-sos");

        if (views[i]) {
            if (views[i].id === "view-sos") {
                window.galaxyPaused = true;
            } else {
                window.galaxyPaused = false;
                clearAllTimers();
            }
        }

        // Una sola transición, breve y sin escala (la escala desenfocaba el texto).
        if (views[i]) {
            const reduced = prefersReducedMotion();
            // Entra desde el lado de su pestaña: el movimiento dice hacia dónde fuiste.
            gsap.fromTo(views[i],
                { opacity: 0, x: reduced ? 0 : direction * 14 },
                {
                    opacity: 1,
                    x: 0,
                    duration: reduced ? 0 : 0.22,
                    ease: "power2.out",
                    clearProps: "opacity,transform",
                    onComplete: () => {
                        if (tabs[i]?.id === "tab-bullseye") refreshChart();
                    }
                }
            );
        }
    };

    // Botón "atrás" / "adelante" del navegador o del teléfono.
    window.addEventListener("popstate", (e) => {
        const slug = e.state?.tab || location.hash.slice(1) || slugs[0];
        const idx = slugs.indexOf(slug);
        activateTab(idx === -1 ? 0 : idx, { fromHistory: true });
    });

    // Abrir con #sendero, #sos, etc. lleva directo a esa sección.
    const initial = slugs.indexOf(location.hash.slice(1));
    if (initial > 0) activateTab(initial, { fromHistory: true });
    history.replaceState({ tab: slugs[current] }, "", location.hash || location.pathname + location.search);

    tabs.forEach((tab, i) => {
        if (!tab) return;
        tab.addEventListener("click", () => activateTab(i));
        tab.addEventListener("keydown", (e) => {
            let next = null;
            if (e.key === "ArrowRight" || e.key === "ArrowDown") next = (i + 1) % tabs.length;
            else if (e.key === "ArrowLeft" || e.key === "ArrowUp") next = (i - 1 + tabs.length) % tabs.length;
            else if (e.key === "Home") next = 0;
            else if (e.key === "End") next = tabs.length - 1;
            if (next === null) return;
            e.preventDefault();
            activateTab(next, { setFocus: true });
        });
    });
}

function initTheme() {
    const savedTheme = localStorage.getItem(LS.theme);
    const isDark = savedTheme === "dark";
    
    const updateThemeBtn = (dark) => {
        // La barra del navegador continúa el color de la cabecera.
        document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#1E293B" : "#DDF0E6");
        if (!el.themeBtn) return;
        el.themeBtn.setAttribute("aria-label", dark ? "Cambiar a modo claro" : "Cambiar a modo oscuro");
        const label = document.getElementById("themeBtnText");
        if (label) label.textContent = dark ? "Modo claro" : "Modo oscuro";
    };

    if (isDark) {
        document.body.classList.add("dark-theme");
    }
    updateThemeBtn(isDark);

    el.themeBtn?.addEventListener("click", () => {
        const isDarkNow = document.body.classList.toggle("dark-theme");
        localStorage.setItem(LS.theme, isDarkNow ? "dark" : "light");
        updateThemeBtn(isDarkNow);
        if (isSoundEnabled()) SoundFX.click();
    });
}

function initSoundToggle() {
    const updateIcon = (enabled) => {
        if (!el.soundBtn) return;
        el.soundBtn.classList.toggle("muted", !enabled);
        el.soundBtn.setAttribute("aria-label", enabled ? "Silenciar sonido" : "Activar sonido");
        const label = document.getElementById("soundBtnText");
        if (label) label.textContent = enabled ? "Silenciar sonidos" : "Activar sonidos";
    };
    updateIcon(isSoundEnabled());

    el.soundBtn?.addEventListener("click", () => {
        const enabled = toggleSound();
        updateIcon(enabled);
        if (enabled) SoundFX.approval();
    });
}

function initResetAll() {
    const deleteModal = document.getElementById("deleteModal");
    const cancelBtn = document.getElementById("cancelDeleteBtn");
    const confirmBtn = document.getElementById("confirmDeleteBtn");
    const timerEl = document.getElementById("deleteTimer");

    let countdownTimer = null;
    let deleteOpener = null;

    el.resetBtn?.addEventListener("click", () => {
        if (!deleteModal) {
            // Fallback if modal not found
            showConfirmModal("¿Borrar todos los datos?", "Esta acción restablecerá la aplicación a su estado inicial.", { okText: "Borrar todo", isDanger: true }).then(ok => {
                if (ok) {
                    localStorage.clear();
                    window.location.reload();
                }
            });
            return;
        }
        // Show modal
        deleteOpener = document.activeElement;
        deleteModal.style.display = "flex";
        requestAnimationFrame(() => {
            deleteModal.style.opacity = 1;
            deleteModal.style.pointerEvents = "auto";
            cancelBtn?.focus();
        });
        // Countdown
        confirmBtn.disabled = true;
        let count = 3;
        if (timerEl) timerEl.textContent = count;
        if (countdownTimer) clearInterval(countdownTimer);
        countdownTimer = setInterval(() => {
            count--;
            if (timerEl) timerEl.textContent = count;
            if (count <= 0) {
                clearInterval(countdownTimer);
                countdownTimer = null;
                confirmBtn.disabled = false;
            }
        }, 1000);
    });

    const hideDeleteModal = () => {
        if (!deleteModal) return;
        if (countdownTimer) { clearInterval(countdownTimer); countdownTimer = null; }
        deleteModal.style.opacity = 0;
        deleteModal.style.pointerEvents = "none";
        setTimeout(() => deleteModal.style.display = "none", 400);
        // El botón vive en el menú, que ya se cerró: devolver el foco a quien lo abre.
        if (deleteOpener && deleteOpener.offsetParent === null) document.getElementById("menuToggleBtn")?.focus();
        else deleteOpener?.focus?.();
    };

    cancelBtn?.addEventListener("click", hideDeleteModal);
    attachModalKeyboard(deleteModal, hideDeleteModal);

    confirmBtn?.addEventListener("click", () => {
        localStorage.clear();
        window.location.reload();
    });

    // Close on backdrop click
    deleteModal?.addEventListener("click", (e) => {
        if (e.target === deleteModal) hideDeleteModal();
    });
}

function initExport() {
    el.exportBtn?.addEventListener("click", runExport);
}
