"use strict";

// Arte provisional dibujado con código. Cada pieza tiene un `src` vacío: cuando
// exista el archivo definitivo (ver ASSETS_PENDIENTES.md), basta con escribir
// su ruta aquí y añadirla a ASSETS en sw.js; el resto de la app no cambia.

const leafSvg = (body, shade, vein) => `
  <svg viewBox="0 0 200 90" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M12 47 C 24 12, 78 2, 124 6 C 158 9, 184 26, 197 45 C 182 68, 152 84, 116 85 C 70 87, 26 80, 12 47 Z" fill="${body}"/>
    <path d="M12 47 C 26 80, 70 87, 116 85 C 152 84, 182 68, 197 45 C 140 50, 70 52, 12 47 Z" fill="${shade}"/>
    <path d="M0 50 C 6 48, 9 47, 14 47" stroke="${vein}" stroke-width="2" fill="none" stroke-linecap="round" vector-effect="non-scaling-stroke"/>
    <path d="M14 47 C 70 52, 140 50, 197 45" stroke="${vein}" stroke-width="2" fill="none" stroke-linecap="round" opacity="0.28" vector-effect="non-scaling-stroke"/>
    <path d="M48 49 C 58 36, 66 26, 78 17 M88 50 C 98 37, 108 26, 122 18 M130 49 C 140 40, 148 32, 158 26 M56 50 C 66 60, 74 68, 84 75 M98 50 C 108 60, 116 67, 128 73" stroke="${vein}" stroke-width="1" fill="none" stroke-linecap="round" opacity="0.25" vector-effect="non-scaling-stroke"/>
  </svg>`;

/** ID en ASSETS_PENDIENTES.md: HOJA-01 a HOJA-03. */
const LEAF_SPRITES = [
    { src: null, svg: leafSvg("#C4E3A8", "#B2D793", "#5E8F4B") },
    { src: null, svg: leafSvg("#B5DFC0", "#A0D2AE", "#43825A") },
    { src: null, svg: leafSvg("#D9E3A0", "#CBD78B", "#84913B") }
];

/** HOJA-04: la hoja de un pensamiento que regresa (tono otoñal). */
const LEAF_RETURN_SPRITE = { src: null, svg: leafSvg("#F6D69A", "#EFC67D", "#A86E22") };

/** RAMA-01. */
const BRANCH_SPRITE = {
    src: null,
    svg: `
  <svg viewBox="0 0 90 26" xmlns="http://www.w3.org/2000/svg">
    <path d="M2 8 C 18 4, 34 14, 50 9 C 64 5, 76 10, 88 7" stroke="#5c3a21" stroke-width="7" stroke-linecap="round" fill="none"/>
    <path d="M2 8 C 18 4, 34 14, 50 9 C 64 5, 76 10, 88 7" stroke="#8b5e34" stroke-width="3.5" stroke-linecap="round" fill="none"/>
    <path d="M30 10 L 24 20" stroke="#5c3a21" stroke-width="4" stroke-linecap="round" fill="none"/>
    <path d="M58 8 L 64 1" stroke="#5c3a21" stroke-width="4" stroke-linecap="round" fill="none"/>
  </svg>`
};

const render = (sprite) => sprite.src
    ? `<img src="${sprite.src}" alt="" draggable="false">`
    : sprite.svg;

export function renderLeafSprite(isReturn = false) {
    return render(isReturn
        ? LEAF_RETURN_SPRITE
        : LEAF_SPRITES[Math.floor(Math.random() * LEAF_SPRITES.length)]);
}

export function renderBranchSprite() {
    return render(BRANCH_SPRITE);
}
