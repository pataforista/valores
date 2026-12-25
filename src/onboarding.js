"use strict";

import { LS, attachModalKeyboard } from "./utils.js";
import { CompassAvatar } from "./avatar.js";
import { introScene } from "./scenes.js";

const ONBOARDING_STEPS = [
    {
        title: "Te damos la bienvenida",
        text: "Valores del Valle te ayuda a responder dos preguntas: ¿qué te importa? y ¿qué puedes hacer hoy por eso?\n\nSe apoya en ACT y DBT, dos terapias con ejercicios prácticos.",
        scene: "compass",
    },
    {
        title: "Elige lo que te importa",
        text: "En Valores, toca las cartas que hablen de cómo quieres vivir. Con tres basta para empezar; caben diez.\n\nUn valor es una dirección, no una meta: nunca se termina de cumplir.",
        scene: "values",
    },
    {
        title: "Mira dónde estás y da un paso",
        text: "La Diana muestra qué tan cerca vives hoy de tus valores.\n\nEl Sendero convierte uno de ellos en algo pequeño y con fecha: «llamar a mi hermana el viernes».",
        scene: "path",
    },
    {
        title: "Para cuando se pone difícil",
        text: "Hojas: observar un pensamiento sin pelear con él.\nMiedos: acercarte poco a poco a lo que evitas.\nSOS: bajar la intensidad cuando una emoción te rebasa.",
        scene: "leaf",
    },
    {
        title: "Lo que escribes se queda aquí",
        text: "No hay cuenta ni servidor: todo vive en este dispositivo. Si borras los datos del navegador, se pierde; si alguien más usa el dispositivo, podría verlo.\n\nDesde el menú ⋯ puedes descargar un respaldo.",
        scene: "lock",
    },
];

let currentStep = 0;
let modal = null;
let track = null;
let dots = null;
let onboardingOpener = null;

/**
 * Muestra el onboarding modal.
 */
export function showOnboarding() {
    if (modal) modal.remove();

    onboardingOpener = document.activeElement;
    modal = document.createElement("div");
    modal.id = "onboardingModal";
    modal.className = "carousel-modal";
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.setAttribute("aria-label", "Introducción a Valores del Valle");
    modal.tabIndex = -1;
    modal.style.cssText = `
        display: flex;
        opacity: 1;
        pointer-events: auto;
        z-index: 9999;
    `;
    modal.innerHTML = `
        <div class="carousel-wrap" style="max-height: 90vh; overflow-y: auto;">
            <div class="carousel-track" id="onboardingTrack" aria-live="polite"></div>
            <div class="carousel-dots" id="onboardingDots"></div>
            <div class="intro-controls" style="display: flex; gap: 8px; justify-content: center; margin-top: 16px;">
                <button class="btn" id="onboardingPrev">Anterior</button>
                <button class="btn primary" id="onboardingNext">Siguiente</button>
            </div>
            <button class="btn ghost" id="closeOnboarding" style="margin-top:10px; width:100%;">Saltar introducción</button>
        </div>
    `;
    document.body.appendChild(modal);

    track = document.getElementById("onboardingTrack");
    dots = document.getElementById("onboardingDots");

    // Renderizar slides
    track.innerHTML = ONBOARDING_STEPS.map(s => `
        <div class="intro-slide">
            ${introScene(s.scene)}
            <h2>${s.title}</h2>
            <p style="white-space: pre-wrap;">${s.text}</p>
        </div>
    `).join("");

    dots.innerHTML = ONBOARDING_STEPS.map((_, i) => `
        <button class="dot ${i === 0 ? "active" : ""}" data-index="${i}" type="button" aria-label="Paso ${i + 1} de ${ONBOARDING_STEPS.length}"></button>
    `).join("");

    currentStep = 0;
    updateSlide();

    const nextBtn = document.getElementById("onboardingNext");
    const prevBtn = document.getElementById("onboardingPrev");
    const closeBtn = document.getElementById("closeOnboarding");

    nextBtn.addEventListener("click", () => {
        if (currentStep < ONBOARDING_STEPS.length - 1) {
            currentStep++;
            updateSlide();
        } else {
            finishOnboarding();
        }
    });

    prevBtn.addEventListener("click", () => {
        if (currentStep > 0) {
            currentStep--;
            updateSlide();
        }
    });

    closeBtn.addEventListener("click", finishOnboarding);

    // Navegación por puntos
    dots.addEventListener("click", (e) => {
        const dot = e.target.closest(".dot");
        if (dot) {
            currentStep = parseInt(dot.dataset.index, 10);
            updateSlide();
        }
    });

    // Teclado: flechas de navegación
    modal.addEventListener("keydown", (e) => {
        if (e.key === "ArrowRight" || e.key === "ArrowDown") {
            e.preventDefault();
            if (currentStep < ONBOARDING_STEPS.length - 1) currentStep++;
            updateSlide();
        }
        if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
            e.preventDefault();
            if (currentStep > 0) currentStep--;
            updateSlide();
        }
    });

    attachModalKeyboard(modal, finishOnboarding);

    // Enfocar el control inicial
    // Sin desplazar: en pantallas bajas la ventana abría a media explicación.
    nextBtn.focus({ preventScroll: true });
}

function updateSlide() {
    if (!track || !dots) return;
    track.style.transform = `translateX(-${currentStep * 100}%)`;
    const dotButtons = dots.querySelectorAll(".dot");
    dotButtons.forEach((dot, i) => {
        dot.classList.toggle("active", i === currentStep);
        dot.setAttribute("aria-current", i === currentStep ? "step" : "false");
    });
    track.querySelectorAll(".intro-slide").forEach((slide, i) => slide.setAttribute("aria-hidden", String(i !== currentStep)));
    const nextBtn = document.getElementById("onboardingNext");
    if (nextBtn) {
        nextBtn.textContent = currentStep === ONBOARDING_STEPS.length - 1 ? "Elegir mis valores" : "Siguiente";
    }
    document.getElementById("onboardingPrev").disabled = currentStep === 0;
}

function finishOnboarding() {
    localStorage.setItem(LS.seenOnboarding, "true");
    if (modal) {
        modal.remove();
        modal = null;
        track = null;
        dots = null;
    }
    onboardingOpener?.focus?.();
    setTimeout(() => {
        CompassAvatar.speak("Hola. Soy tu brújula: te acompaño en el camino.", "happy");
    }, 600);
}

/**
 * Inicializa el onboarding solo si no se ha visto antes.
 */
export function initOnboarding() {
    const seen = localStorage.getItem(LS.seenOnboarding) === "true";
    if (!seen) {
        setTimeout(showOnboarding, 800);
    }
}
