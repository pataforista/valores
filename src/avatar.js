"use strict";

import { SoundFX, isSoundEnabled } from "./audio.js";
import { renderIcon } from "./icons.js";
import { LS } from "./utils.js";

const STATES = ["neutral", "happy", "worried", "tired", "surprised"];

function initBlinkEffect() {
    const eyes = document.getElementById("eyes");
    if (!eyes) return;

    const blink = () => {
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        gsap.killTweensOf(eyes);
        gsap.timeline({
            onComplete: () => {
                const next = 1700 + Math.random() * 3200;
                setTimeout(blink, next);
            }
        })
            .to(eyes, { scaleY: 0.08, duration: 0.09, transformOrigin: "center center", ease: "power1.in" })
            .to(eyes, { scaleY: 1, duration: 0.1, ease: "power1.out" })
            .to(eyes, { scaleY: 0.18, duration: 0.06, ease: "power1.in", delay: 0.12 })
            .to(eyes, { scaleY: 1, duration: 0.08, ease: "power1.out" });
    };

    setTimeout(blink, 1400);
}

export const CompassAvatar = (function () {
    let box, compass, bubble, bubbleText, pupilL, pupilR, shineL, shineR;
    let speakTimer;

    function init() {
        box = document.getElementById("avatarBox");
        const root = document.getElementById("avatarRoot");
        if (!box || !root) return;

        compass = document.getElementById("compass");
        initBlinkEffect();
        bubble = document.getElementById("avatarBubble");
        bubbleText = document.getElementById("avatarText");
        pupilL = document.getElementById("pupilL");
        pupilR = document.getElementById("pupilR");
        shineL = document.getElementById("shineL");
        shineR = document.getElementById("shineR");

        setState("neutral");

        // Toggle avatar complete visibility
        const visibilityBtn = document.getElementById("toggleAvatarVisibilityBtn");
        const visibilityText = document.getElementById("avatarVisibilityText");
        
        const updateVisibility = () => {
            const isHidden = localStorage.getItem("vv_avatar_hidden") === "true";
            root.hidden = isHidden;
            if (visibilityText) {
                visibilityText.textContent = isHidden ? "Mostrar Brújula" : "Ocultar Brújula";
            }
        };

        updateVisibility();

        visibilityBtn?.addEventListener("click", (e) => {
            e.stopPropagation();
            const isHidden = localStorage.getItem("vv_avatar_hidden") === "true";
            localStorage.setItem("vv_avatar_hidden", isHidden ? "false" : "true");
            updateVisibility();
        });

        // Minimization logic
        const toggleBtn = document.getElementById("toggleAvatarBtn");
        const isMinimized = localStorage.getItem("vv_avatar_minimized") === "true";
        if (isMinimized) {
            root.classList.add("minimized");
            if (toggleBtn) {
                toggleBtn.innerHTML = renderIcon("compass", { size: 14 });
                toggleBtn.setAttribute("aria-label", "Restaurar Brújula");
                toggleBtn.setAttribute("title", "Restaurar Brújula");
            }
        } else {
            if (toggleBtn) {
                toggleBtn.innerHTML = renderIcon("cross", { size: 14 });
                toggleBtn.setAttribute("aria-label", "Minimizar Brújula");
                toggleBtn.setAttribute("title", "Minimizar Brújula");
            }
        }

        toggleBtn?.addEventListener("click", (e) => {
            e.stopPropagation();
            const minimized = root.classList.toggle("minimized");
            localStorage.setItem("vv_avatar_minimized", minimized ? "true" : "false");
            toggleBtn.innerHTML = minimized ? renderIcon("compass", { size: 14 }) : renderIcon("cross", { size: 14 });
            toggleBtn.setAttribute("aria-label", minimized ? "Restaurar Brújula" : "Minimizar Brújula");
            toggleBtn.setAttribute("title", minimized ? "Restaurar Brújula" : "Minimizar Brújula");
        });

        // Clicking the minimized indicator restores it
        root.addEventListener("click", (e) => {
            if (root.classList.contains("minimized")) {
                if (e.target === toggleBtn) return;
                root.classList.remove("minimized");
                localStorage.setItem("vv_avatar_minimized", "false");
                if (toggleBtn) {
                    toggleBtn.innerHTML = renderIcon("cross", { size: 14 });
                    toggleBtn.setAttribute("aria-label", "Minimizar Brújula");
                    toggleBtn.setAttribute("title", "Minimizar Brújula");
                }
                speak("Brújula disponible.", "neutral");
            }
        });

        box.addEventListener("click", (e) => {
            if (root.classList.contains("minimized")) return;
            e.stopPropagation();
            const r = Math.random();
            if (r < 0.33) speak("¡Aquí estoy! ¿Seguimos al norte?", "happy");
            else if (r < 0.66) speak("Tú tienes el control del timón.", "neutral");
            else speak("¡Bip bip! Lista para navegar.", "surprised");
        });

        document.addEventListener("mousemove", (e) => {
            const r = box.getBoundingClientRect();
            const cx = r.left + r.width / 2;
            const cy = r.top + r.height / 2;
            const nx = (e.clientX - cx) / (r.width / 2);
            const ny = (e.clientY - cy) / (r.height / 2);
            setPupilOffset(nx * 3.8, ny * 3.2);
        });

        // Descartar la burbuja al hacer clic o toque sobre ella
        bubble?.addEventListener("click", dismissBubble);

        // Ocultar la burbuja si el usuario interactúa con un campo de formulario o hace scroll
        document.addEventListener("focusin", (e) => {
            if (e.target.matches("input, textarea, select")) dismissBubble();
        });
        // Un comentario pertenece a la ventana donde nació: no viaja a la siguiente.
        document.querySelector(".tabs")?.addEventListener("click", dismissBubble);
        document.getElementById("menuToggleBtn")?.addEventListener("click", dismissBubble);

        window.addEventListener("scroll", () => {
            if (bubble?.classList.contains("show")) dismissBubble();
        }, { passive: true });

        const hasSeenOnboarding = localStorage.getItem(LS.seenOnboarding) === "true";
        // Saludo una vez por sesión: conserva la presencia sin tapar contenido en cada recarga.
        let greeted = false;
        try { greeted = sessionStorage.getItem("vv_avatar_greeted") === "1"; } catch { /* sin almacenamiento */ }
        if (hasSeenOnboarding && !greeted) {
            try { sessionStorage.setItem("vv_avatar_greeted", "1"); } catch { /* sin almacenamiento */ }
            setTimeout(() => {
                if (!document.body.classList.contains("in-sos")) {
                    speak("Hola. Soy tu brújula: te acompaño en el camino.", "happy");
                }
            }, 1000);
        }
    }

    function setState(next) {
        if (!compass) return;
        STATES.forEach(s => compass.classList.remove("state-" + s));
        compass.classList.add("state-" + next);
    }

    // gsap deja opacity/transform en línea: quitar solo .show dejaba la burbuja visible.
    function dismissBubble() {
        clearTimeout(speakTimer);
        if (!bubble) return;
        gsap.killTweensOf(bubble);
        bubble.classList.remove("show");
        gsap.set(bubble, { clearProps: "opacity,transform" });
    }

    function speak(text, nextState) {
        if (!compass) return;
        // En SOS la Brújula está oculta: no hablar ni sonar sobre la técnica en curso.
        if (document.body.classList.contains("in-sos")) return;
        if (nextState) setState(nextState);

        if (bubbleText) bubbleText.textContent = text;
        if (bubble) {
            // En el teléfono el globo ocupa la cabecera: si estaba replegada, vuelve con él.
            document.querySelector("header")?.classList.remove("header-hidden");
            bubble.classList.add("show");
            const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
            gsap.fromTo(bubble, { scale: reduced ? 1 : 0.8, opacity: 0, y: 0 }, { scale: 1, opacity: 1, y: 0, duration: reduced ? 0 : 0.3, ease: "back.out(1.7)" });

            clearTimeout(speakTimer);
            speakTimer = setTimeout(() => {
                gsap.to(bubble, { scale: reduced ? 1 : 0.8, opacity: 0, duration: reduced ? 0 : 0.2, onComplete: () => bubble.classList.remove("show") });
            }, 4000);
        }

        compass.classList.add("talking");
        setTimeout(() => compass.classList.remove("talking"), 1500);

        if (isSoundEnabled()) SoundFX.click();
    }

    function setPupilOffset(dx, dy) {
        if (!pupilL) return;
        const x = Math.max(-3.2, Math.min(3.2, dx));
        const y = Math.max(-2.6, Math.min(2.6, dy));
        const xs = dx * 0.7;
        const ys = dy * 0.7;

        const pupils = [pupilL, pupilR];
        const shines = [shineL, shineR];

        pupils.forEach(p => {
            p.style.setProperty("--px", x + "px");
            p.style.setProperty("--py", y + "px");
        });
        shines.forEach(s => {
            s.style.setProperty("--px", xs + "px");
            s.style.setProperty("--py", ys + "px");
        });
    }

    return {
        init,
        speak,
        setState
    };
})();
