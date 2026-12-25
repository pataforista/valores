"use strict";

import { LS, safeJSONParse, toast, AREA_LABELS, AREA_COLORS, showConfirmModal, prefersReducedMotion, emitDataChange, goToTab } from "./utils.js";
import { SoundFX } from "./audio.js";
import { recordBullseyeUpdate } from "./notifications.js";
import { unlockAchievement } from "./achievements.js";
import { renderIcon } from "./icons.js";

const AREAS = ["work", "rel", "growth", "leisure"];
const MAX_HISTORY = 60;
const STEP = 5;

let bullseyeData = safeJSONParse(localStorage.getItem(LS.bullseye), {
    work: 50,
    rel: 50,
    growth: 50,
    leisure: 50
});

let chart = null;

let bullseyeHistory = safeJSONParse(localStorage.getItem(LS.bullseyeHistory), []);
let evolutionChart = null;

const areaColors = () => AREAS.map(k => AREA_COLORS[document.body.classList.contains("dark-theme") ? "dark" : "light"][k]);

// Palabra que acompaña al número: con "Ver números" apagado sigue habiendo lectura.
function wordForCloseness(value) {
    if (value <= 20) return "Muy lejos";
    if (value <= 40) return "Lejos";
    if (value <= 60) return "A medias";
    if (value <= 80) return "Cerca";
    return "Muy cerca";
}

function injectIcons() {
    const labels = {
        top: document.querySelector(".bullseye-label-top"),
        right: document.querySelector(".bullseye-label-right"),
        bottom: document.querySelector(".bullseye-label-bottom"),
        left: document.querySelector(".bullseye-label-left")
    };

    if (labels.top) labels.top.innerHTML = `<div class="bullseye-icon">${renderIcon("briefcase", { size: 20 })}</div><span>${AREA_LABELS.work}</span>`;
    if (labels.right) labels.right.innerHTML = `<div class="bullseye-icon">${renderIcon("heart", { size: 20 })}</div><span>${AREA_LABELS.rel}</span>`;
    if (labels.bottom) labels.bottom.innerHTML = `<div class="bullseye-icon">${renderIcon("leaf", { size: 20 })}</div><span>${AREA_LABELS.growth}</span>`;
    if (labels.left) labels.left.innerHTML = `<div class="bullseye-icon">${renderIcon("sun", { size: 20 })}</div><span>${AREA_LABELS.leisure}</span>`;
}

export function initBullseye() {
    AREAS.forEach(key => {
        if (!Number.isFinite(bullseyeData[key])) bullseyeData[key] = 50;
    });
    // Los gráficos usan la misma letra que el resto de la app.
    if (window.Chart) window.Chart.defaults.font.family = "Outfit, system-ui, sans-serif";
    injectIcons();
    createRadar();
    wireSliders();
    wireActions();
    renderReadings();
    renderInsight();

    // El color de cada área depende del tema.
    new MutationObserver(() => {
        applyRadarColors();
        if (document.getElementById("view-bullseye")?.classList.contains("active")) refreshChart();
    }).observe(document.body, { attributes: true, attributeFilter: ["class"] });
}

function createRadar() {
    const board = document.getElementById("targetBoard");
    if (!board) return;
    const canvas = document.createElement("canvas");
    // Los deslizadores son el control accesible; la diana es su versión directa.
    canvas.setAttribute("aria-hidden", "true");
    board.appendChild(canvas);
    try {
        chart = new Chart(canvas, {
            type: "radar",
            data: {
                labels: AREAS.map(k => AREA_LABELS[k]),
                datasets: [{
                    label: "Mi alineación",
                    data: AREAS.map(k => bullseyeData[k]),
                    borderWidth: 2,
                    pointRadius: 10,
                    pointHoverRadius: 12,
                    pointBorderWidth: 3
                }]
            },
            options: {
                scales: {
                    r: {
                        min: 0,
                        max: 100,
                        reverse: true, // 100 es el centro
                        startAngle: 45, // ejes en diagonal: las etiquetas viven en las esquinas
                        ticks: { display: false, stepSize: 20 },
                        grid: { circular: true, color: "rgba(148, 163, 184, 0.35)" },
                        angleLines: { color: "rgba(148, 163, 184, 0.35)" },
                        pointLabels: { display: false }
                    }
                },
                layout: { padding: 12 },
                plugins: {
                    legend: { display: false },
                    tooltip: { callbacks: { label: (ctx) => `${wordForCloseness(ctx.raw)} (${ctx.raw})` } }
                },
                animation: prefersReducedMotion() ? false : { duration: 500, easing: "easeOutQuart" },
                maintainAspectRatio: true,
                responsive: true
            }
        });
        applyRadarColors();
        wireBoard(board, canvas);
    } catch (e) {
        console.error("Chart.js no está disponible; la Diana funciona solo con las barras.", e);
        canvas.remove();
        board.hidden = true;
    }
}

function applyRadarColors() {
    if (!chart) return;
    const isDark = document.body.classList.contains("dark-theme");
    const ds = chart.data.datasets[0];
    ds.backgroundColor = isDark ? "rgba(129, 230, 217, 0.16)" : "rgba(74, 114, 124, 0.16)";
    ds.borderColor = isDark ? "rgba(129, 230, 217, 0.6)" : "rgba(74, 114, 124, 0.6)";
    ds.pointBackgroundColor = areaColors();
    ds.pointHoverBackgroundColor = areaColors();
    ds.pointBorderColor = isDark ? "#1E293B" : "#FFFFFF";
    ds.pointHoverBorderColor = ds.pointBorderColor;
    chart.update("none");
}

/** Arrastrar un punto o tocar la diana cambia el área de ese cuadrante. */
function wireBoard(board, canvas) {
    const read = (e) => {
        const rect = canvas.getBoundingClientRect();
        const scale = chart.scales.r;
        const dx = e.clientX - rect.left - scale.xCenter;
        const dy = e.clientY - rect.top - scale.yCenter;
        const index = dx >= 0 ? (dy < 0 ? 0 : 1) : (dy >= 0 ? 2 : 3);
        return { dx, dy, index, scale };
    };
    // Distancia medida sobre el eje, no en línea recta: el punto sigue al dedo.
    const valueOnAxis = ({ dx, dy, scale }, index) => {
        const [sx, sy] = [[1, -1], [1, 1], [-1, 1], [-1, -1]][index];
        const along = (dx * sx + dy * sy) / Math.SQRT2;
        const raw = 100 * (1 - along / scale.drawingArea);
        return Math.min(100, Math.max(0, Math.round(raw / STEP) * STEP));
    };
    const nearHandle = (e) => {
        const p = read(e);
        const point = chart.getDatasetMeta(0).data[p.index];
        return Math.hypot(p.dx + p.scale.xCenter - point.x, p.dy + p.scale.yCenter - point.y) <= 30 ? p.index : -1;
    };

    let dragging = -1;
    let dragged = false;
    // Solo se bloquea el desplazamiento de la página si el dedo cae sobre un punto.
    board.addEventListener("touchstart", (e) => {
        if (e.touches.length === 1 && nearHandle(e.touches[0]) !== -1) e.preventDefault();
    }, { passive: false });
    board.addEventListener("pointerdown", (e) => {
        dragged = false;
        dragging = nearHandle(e);
        if (dragging === -1) return;
        board.setPointerCapture(e.pointerId);
        board.classList.add("is-dragging");
    });
    board.addEventListener("pointermove", (e) => {
        if (dragging === -1) {
            if (e.pointerType === "mouse") board.style.cursor = nearHandle(e) === -1 ? "pointer" : "grab";
            return;
        }
        dragged = true;
        setArea(AREAS[dragging], valueOnAxis(read(e), dragging));
    });
    const endDrag = () => {
        dragging = -1;
        board.classList.remove("is-dragging");
    };
    board.addEventListener("pointerup", endDrag);
    board.addEventListener("pointercancel", endDrag);
    board.addEventListener("click", (e) => {
        if (dragged) { dragged = false; return; }
        const p = read(e);
        if (Math.hypot(p.dx, p.dy) > p.scale.drawingArea + 12) return;
        setArea(AREAS[p.index], valueOnAxis(p, p.index), { animate: true });
        SoundFX.click();
    });
}

function setArea(key, value, { animate = false } = {}) {
    if (bullseyeData[key] === value) return;
    bullseyeData[key] = value;
    const input = document.getElementById(`input-${key}`);
    if (input) input.value = value;
    renderReadings();
    updateChart(animate);
    setStatus("Cambios sin guardar.");
}

function wireSliders() {
    AREAS.forEach(key => {
        const input = document.getElementById(`input-${key}`);
        input?.addEventListener("input", () => setArea(key, Number(input.value)));
    });
}

function renderReadings() {
    AREAS.forEach(key => {
        const value = bullseyeData[key];
        const input = document.getElementById(`input-${key}`);
        const num = document.getElementById(`num-${key}`);
        const word = document.getElementById(`word-${key}`);
        if (input) {
            input.value = value;
            input.setAttribute("aria-valuetext", `${value}, ${wordForCloseness(value).toLowerCase()}`);
        }
        if (num) num.textContent = value;
        if (word) word.textContent = wordForCloseness(value);
    });
}

function setStatus(text) {
    const status = document.getElementById("bullseyeStatus");
    if (status && status.textContent !== text) status.textContent = text;
}

/** Tras guardar, señala el área más lejana y ofrece convertirla en un paso. */
function renderInsight() {
    const banner = document.getElementById("bullseyeInsight");
    if (!banner) return;
    const last = bullseyeHistory[bullseyeHistory.length - 1];
    if (!last) { banner.hidden = true; return; }
    const lowest = Math.min(...AREAS.map(k => last[k]));
    const far = AREAS.filter(k => last[k] === lowest);
    banner.hidden = false;
    const btn = document.getElementById("bullseyeInsightBtn");
    if (far.length === AREAS.length) {
        document.getElementById("bullseyeInsightText").textContent = "Tus cuatro áreas están a la misma distancia. ¿Por cuál te gustaría empezar?";
    } else {
        const names = far.map(k => AREA_LABELS[k]).join(" y ");
        document.getElementById("bullseyeInsightText").textContent = `Lo que hoy queda más lejos: ${names}. ¿Qué paso pequeño te acercaría?`;
    }
    btn.onclick = () => {
        goToTab("path");
        const area = document.getElementById("actionArea");
        if (area && far.length < AREAS.length) {
            area.value = far[0];
            area.dispatchEvent(new Event("change"));
        }
        document.getElementById("actionDesc")?.focus({ preventScroll: true });
    };
}

function describeChange(previous) {
    if (!previous) return "Primera evaluación guardada. Vuelve en una semana y compara.";
    const moves = AREAS
        .map(k => ({ k, diff: bullseyeData[k] - previous[k] }))
        .filter(m => m.diff !== 0)
        .map(m => `${AREA_LABELS[m.k]} ${m.diff > 0 ? "+" : "−"}${Math.abs(m.diff)}`);
    return moves.length ? `Guardada. Desde la vez anterior: ${moves.join(", ")}.` : "Guardada. Sin cambios desde la vez anterior.";
}

function wireActions() {
    document.getElementById("bullseyeSaveBtn")?.addEventListener("click", () => {
        localStorage.setItem(LS.bullseye, JSON.stringify(bullseyeData));

        // Una sola evaluación por día: la última reemplaza a la anterior.
        const today = new Date().toLocaleDateString();
        bullseyeHistory = bullseyeHistory.filter(h => new Date(h.date).toLocaleDateString() !== today);
        const previous = bullseyeHistory[bullseyeHistory.length - 1];
        bullseyeHistory.push({ date: new Date().toISOString(), ...Object.fromEntries(AREAS.map(k => [k, bullseyeData[k]])) });
        bullseyeHistory = bullseyeHistory.slice(-MAX_HISTORY);
        localStorage.setItem(LS.bullseyeHistory, JSON.stringify(bullseyeHistory));
        recordBullseyeUpdate();

        toast("Diana guardada");
        setStatus(describeChange(previous));
        SoundFX.success();
        const board = document.getElementById("targetBoard");
        board?.classList.add("bullseye-success");
        setTimeout(() => board?.classList.remove("bullseye-success"), 900);

        unlockAchievement("bullseye_first");
        if (AREAS.some(k => bullseyeData[k] === 100)) unlockAchievement("bullseye_100");
        const dates = bullseyeHistory.map(h => new Date(h.date).getTime());
        if (Math.max(...dates) - Math.min(...dates) >= 7 * 24 * 60 * 60 * 1000) unlockAchievement("bullseye_week");

        updateEvolutionChart();
        renderInsight();
        emitDataChange();
    });

    // Recolocar los puntos no toca el historial (antes se borraba con el mismo botón).
    document.getElementById("bullseyeResetBtn")?.addEventListener("click", () => {
        const before = { ...bullseyeData };
        const apply = (data) => {
            bullseyeData = { ...data };
            renderReadings();
            updateChart(true);
            setStatus("Cambios sin guardar.");
        };
        apply(Object.fromEntries(AREAS.map(k => [k, 50])));
        toast("Los cuatro puntos volvieron a 50", { actionLabel: "Deshacer", onAction: () => apply(before) });
    });

    document.getElementById("clearHistoryBtn")?.addEventListener("click", async () => {
        const ok = await showConfirmModal(
            "¿Borrar el historial de la Diana?",
            `Se eliminarán ${bullseyeHistory.length} evaluaciones guardadas. No se puede deshacer.`,
            { okText: "Borrar historial" }
        );
        if (!ok) return;
        bullseyeHistory = [];
        localStorage.removeItem(LS.bullseyeHistory);
        updateEvolutionChart();
        renderInsight();
        emitDataChange();
        toast("Historial borrado");
    });

    const toggle = document.getElementById("showNumbersToggle");
    const applyNumbers = () => {
        const show = localStorage.getItem("vv_show_bullseye_numbers") !== "false";
        if (toggle) toggle.checked = show;
        document.querySelectorAll(".area-num").forEach(n => { n.hidden = !show; });
    };
    applyNumbers();
    toggle?.addEventListener("change", () => {
        localStorage.setItem("vv_show_bullseye_numbers", toggle.checked ? "true" : "false");
        applyNumbers();
    });
}

function updateChart(animate = false) {
    if (!chart) return;
    chart.data.datasets[0].data = AREAS.map(k => bullseyeData[k]);
    chart.update(animate && !prefersReducedMotion() ? undefined : "none");
}

function renderHistoryTable() {
    const wrap = document.getElementById("historyTable");
    if (!wrap) return;
    const rows = [...bullseyeHistory].reverse().map(h => `
        <tr><th scope="row">${new Date(h.date).toLocaleDateString("es-MX", { day: "2-digit", month: "short", year: "2-digit" })}</th>${AREAS.map(k => `<td>${Number(h[k])}</td>`).join("")}</tr>`).join("");
    wrap.innerHTML = `<table><thead><tr><th scope="col">Fecha</th>${AREAS.map(k => `<th scope="col">${AREA_LABELS[k].split(" / ")[0]}</th>`).join("")}</tr></thead><tbody>${rows}</tbody></table>`;
}

function updateEvolutionChart() {
    const ctx = document.getElementById("evolutionChart");
    if (!ctx) return;

    if (evolutionChart) {
        evolutionChart.destroy();
        evolutionChart = null;
    }

    // Sin guardados no se dibuja un punto inventado: se explica qué aparecerá aquí.
    const empty = bullseyeHistory.length === 0;
    document.getElementById("evolutionWrap").hidden = empty;
    document.getElementById("historyDetails").hidden = empty;
    document.getElementById("evolutionHint").textContent = empty
        ? "Cuando guardes tu primera evaluación, aquí verás cómo cambia cada área con el tiempo."
        : "Cada evaluación guardada suma un punto. Las bajadas también son información, no fallas.";
    if (empty) return;
    renderHistoryTable();

    const labels = bullseyeHistory.map(h => new Date(h.date).toLocaleDateString("es-MX", { day: "2-digit", month: "2-digit" }));
    const colors = areaColors();

    const isDark = document.body.classList.contains("dark-theme");
    const gridColor = isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.1)";
    const textColor = isDark ? "#E2E8F0" : "#475569";

    try {
        evolutionChart = new Chart(ctx, {
            type: "line",
            data: {
                labels: labels,
                datasets: AREAS.map((key, i) => ({
                    label: AREA_LABELS[key],
                    data: bullseyeHistory.map(h => h[key]),
                    borderColor: colors[i],
                    backgroundColor: colors[i],
                    pointRadius: 4,
                    pointHoverRadius: 6,
                    tension: 0.25,
                    borderWidth: 2
                }))
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                interaction: { mode: "index", intersect: false },
                scales: {
                    x: {
                        grid: { display: false },
                        ticks: { color: textColor }
                    },
                    y: {
                        min: 0,
                        max: 100,
                        grid: { color: gridColor },
                        ticks: { color: textColor, stepSize: 25 }
                    }
                },
                plugins: {
                    legend: {
                        display: true,
                        position: "bottom",
                        labels: { color: textColor, usePointStyle: true, boxHeight: 7, font: { size: 12 } }
                    }
                },
                animation: prefersReducedMotion() ? false : { duration: 500 }
            }
        });
    } catch (e) {
        console.error("Chart.js failed to load for evolution chart.", e);
        const container = document.querySelector(".chart-container-line");
        if (container) {
            container.innerHTML = `
                <div style="padding:16px; border:1px dashed var(--ring); border-radius:8px; text-align:center;">
                    <p class="hint">No se puede renderizar el gráfico del historial porque la librería no está disponible.</p>
                </div>
            `;
        }
    }
}

export function refreshChart() {
    if (chart && typeof chart.resize === "function") {
        chart.resize();
        chart.update("none");
    }
    updateEvolutionChart();
}

export function getBullseye() {
    return bullseyeData;
}
