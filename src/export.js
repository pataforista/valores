"use strict";

import { getActiveValues } from "./values.js";
import { getBullseye } from "./bullseye.js";
import { getCommittedActions } from "./ui_path.js";
import { LS, safeJSONParse, copyToClipboard, toast, AREA_LABELS, formatDateText, showConfirmModal, showCopyFallbackModal } from "./utils.js";
import { SoundFX } from "./audio.js";

export async function runExport() {
    const d = new Date().toLocaleDateString();
    let text = `--- Resumen de Valores y Compromisos (${d}) ---\n\n`;

    const active = getActiveValues();
    if (active.length > 0) {
        text += "Valores principales (Top 10):\n";
        active.forEach((v, i) => {
            text += `${i + 1}. ${v.name}\n`;
        });
    } else {
        text += "Sin valores seleccionados aún.\n";
    }

    const bulls = getBullseye();
    text += "\nEvaluación de la Diana (Alineación %):\n";
    text += `- Trabajo/Educación: ${bulls.work}%\n`;
    text += `- Relaciones: ${bulls.rel}%\n`;
    text += `- Crecimiento: ${bulls.growth}%\n`;
    text += `- Ocio: ${bulls.leisure}%\n`;

    const actions = getCommittedActions();
    if (actions.length > 0) {
        text += "\nCompromisos de acción:\n";
        actions.forEach((a, i) => {
            text += `\n${i + 1}. [${a.done ? "x" : " "}] ${a.title}\n`;
            text += `   • Área: ${AREA_LABELS[a.area] || a.area}\n`;
            text += `   • Valor asociado: ${a.value}\n`;
            const dateText = formatDateText(a.date);
            text += `   • Fecha límite: ${dateText}\n`;
            if (a.internal && a.internal.length > 0) {
                text += "   · Obstáculos Internos (Mente):\n";
                a.internal.forEach(obs => {
                    text += `     - Barrera: "${obs.text}" -> Plan de Aceptación (Mindfulness): "${obs.skill}"\n`;
                });
            }
            if (a.external && a.external.length > 0) {
                text += "   · Obstáculos Externos (Entorno):\n";
                a.external.forEach(obs => {
                    text += `     - Barrera: "${obs.text}" -> Plan de Acción Práctico: "${obs.plan}"\n`;
                });
            }
            text += "\n";
        });
    }

    const exposures = safeJSONParse(localStorage.getItem(LS.exposureLog), []);
    if (exposures.length > 0) {
        text += "\nPrácticas de exposición:\n";
        exposures.forEach(e => {
            text += `- ${formatDateText(e.date)}: ${e.situation} (valor: ${e.value}). Bloqueo ${e.interferenceBefore} -> ${e.interferenceAfter} de 100.\n`;
            if (e.reflection) text += `  Aprendizaje: ${e.reflection}\n`;
        });
    }

    const reflections = safeJSONParse(localStorage.getItem(LS.leavesLog), []);
    if (reflections.length > 0) {
        text += "\nReflexiones de Hojas en el Agua:\n";
        reflections.forEach(r => {
            text += `- ${formatDateText(r.date)}: ${[r.contexto, r.aprendizaje, r.accion].filter(Boolean).join(" / ")}\n`;
        });
    }

    const confirmed = await showConfirmModal(
        "Copiar Resumen para Terapeuta",
        "Incluye tus valores, Diana, pasos, exposiciones y reflexiones. Se copiará al portapapeles de tu dispositivo: ten en cuenta que otros teclados o aplicaciones podrían tener acceso a él. ¿Deseas continuar?",
        { okText: "Copiar al portapapeles", cancelText: "Cancelar", isDanger: false }
    );
    if (!confirmed) return;

    const ok = await copyToClipboard(text);
    if (ok) {
        toast("Resumen copiado al portapapeles");
        SoundFX.success();
    } else {
        await showCopyFallbackModal("Resumen para Terapeuta", text);
    }
}
