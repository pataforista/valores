"use strict";

const canvas = document.getElementById("galaxy-canvas");

if (canvas) {
    try {
        const ctx = canvas.getContext("2d");

        let width = 0;
        let height = 0;
        let motes = [];
        const MOTE_COUNT = 32;

        let primaryColor = "#4A727C";
        let isDark = document.body.classList.contains("dark-theme");

        function updateColors() {
            const style = getComputedStyle(document.documentElement);
            const p = style.getPropertyValue("--primary").trim();
            if (p) primaryColor = p;
            isDark = document.body.classList.contains("dark-theme");
        }

        const prefersReducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
        let rafId = null;
        let time = 0;

        function resize() {
            width = window.innerWidth;
            height = window.innerHeight;
            canvas.width = width;
            canvas.height = height;
        }

        function createMotes() {
            motes = [];
            for (let i = 0; i < MOTE_COUNT; i++) {
                motes.push({
                    x: Math.random() * (width || window.innerWidth),
                    y: Math.random() * (height || window.innerHeight),
                    size: 1.5 + Math.random() * 2,
                    speedY: 0.15 + Math.random() * 0.25,
                    swaySpeed: 0.001 + Math.random() * 0.002,
                    swayDist: 20 + Math.random() * 30,
                    phase: Math.random() * Math.PI * 2,
                    alpha: 0.15 + Math.random() * 0.25
                });
            }
        }

        function drawValleyLayer(baseYRatio, amp, freq, phase, color) {
            const baseY = height * baseYRatio;
            ctx.beginPath();
            ctx.moveTo(0, height);
            ctx.lineTo(0, baseY + Math.sin(phase) * amp);

            const step = 24;
            for (let x = step; x <= width + step; x += step) {
                const y = baseY + Math.sin(x * freq + phase) * amp + Math.cos(x * freq * 0.5 + phase * 0.7) * (amp * 0.5);
                ctx.lineTo(x, y);
            }

            ctx.lineTo(width, height);
            ctx.closePath();
            ctx.fillStyle = color;
            ctx.fill();
        }

        function renderFrame() {
            ctx.clearRect(0, 0, width, height);

            // Ambient background gradient
            const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
            if (isDark) {
                bgGrad.addColorStop(0, "rgba(15, 23, 42, 0)");
                bgGrad.addColorStop(0.6, "rgba(30, 41, 59, 0.25)");
                bgGrad.addColorStop(1, "rgba(74, 114, 124, 0.12)");
            } else {
                bgGrad.addColorStop(0, "rgba(240, 242, 245, 0)");
                bgGrad.addColorStop(0.5, "rgba(91, 140, 150, 0.04)");
                bgGrad.addColorStop(1, "rgba(74, 114, 124, 0.08)");
            }
            ctx.fillStyle = bgGrad;
            ctx.fillRect(0, 0, width, height);

            // Valley contours in bottom third (very gentle, breathing rhythm)
            const breathWave = Math.sin(time * 0.0006) * 6;
            
            if (isDark) {
                drawValleyLayer(0.76, 26 + breathWave, 0.0024, time * 0.0002, "rgba(58, 92, 110, 0.20)");
                drawValleyLayer(0.84, 20 - breathWave * 0.5, 0.0034, time * 0.0003 + 2, "rgba(52, 96, 100, 0.22)");
                drawValleyLayer(0.92, 14 + breathWave * 0.4, 0.0046, time * 0.0002 + 4, "rgba(44, 92, 88, 0.26)");
            } else {
                drawValleyLayer(0.76, 26 + breathWave, 0.0024, time * 0.0002, "rgba(176, 208, 224, 0.30)");
                drawValleyLayer(0.84, 20 - breathWave * 0.5, 0.0034, time * 0.0003 + 2, "rgba(160, 210, 186, 0.32)");
                drawValleyLayer(0.92, 14 + breathWave * 0.4, 0.0046, time * 0.0002 + 4, "rgba(134, 194, 164, 0.32)");
            }

            // Floating gentle breeze motes
            motes.forEach(m => {
                if (!prefersReducedMotion) {
                    m.y -= m.speedY;
                    if (m.y < -20) {
                        m.y = height + 20;
                        m.x = Math.random() * width;
                    }
                }

                const sway = Math.sin(time * m.swaySpeed + m.phase) * m.swayDist;
                const drawX = m.x + sway;
                const drawY = m.y;

                ctx.beginPath();
                ctx.arc(drawX, drawY, m.size, 0, Math.PI * 2);
                ctx.fillStyle = primaryColor;
                ctx.globalAlpha = isDark ? m.alpha * 0.4 : m.alpha * 0.3;
                ctx.fill();
            });

            ctx.globalAlpha = 1.0;
        }

        function animate(now) {
            rafId = null;
            if (window.galaxyPaused) {
                if (!prefersReducedMotion) rafId = requestAnimationFrame(animate);
                return;
            }

            time = now || performance.now();
            renderFrame();

            if (!prefersReducedMotion) {
                rafId = requestAnimationFrame(animate);
            }
        }

        function init() {
            resize();
            updateColors();
            createMotes();

            const themeObserver = new MutationObserver(() => {
                updateColors();
                if (prefersReducedMotion) renderFrame();
            });
            themeObserver.observe(document.body, { attributes: true, attributeFilter: ["class"] });

            window.addEventListener("resize", () => {
                resize();
                if (prefersReducedMotion) renderFrame();
            }, { passive: true });

            if (prefersReducedMotion) {
                renderFrame();
            } else {
                rafId = requestAnimationFrame(animate);
            }

            document.addEventListener("visibilitychange", () => {
                if (document.hidden) {
                    if (rafId != null) { cancelAnimationFrame(rafId); rafId = null; }
                } else if (!prefersReducedMotion && rafId == null) {
                    rafId = requestAnimationFrame(animate);
                }
            });
        }

        init();
    } catch (e) {
        console.error("Valle atmosphere canvas failed initialization:", e);
    }
}
