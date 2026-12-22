"use strict";

// Escenas dibujadas con código (ver ASSETS_PENDIENTES.md). Todas son
// decorativas: el texto que las acompaña ya cuenta lo mismo.

const scene = (tint, body, height = 150) => `
  <svg class="scene" viewBox="0 0 240 ${height}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false" fill="none" stroke-linecap="round" stroke-linejoin="round">
    <rect width="240" height="${height}" rx="18" fill="var(--pastel-${tint})"/>${body}
  </svg>`;

const person = (x, y, shirt = "#4F8A9B") => `
  <g transform="translate(${x} ${y})">
    <path d="M-5 0 L-7 20 M5 0 L8 20" stroke="#3E5366" stroke-width="6"/>
    <path d="M-9 -24 Q0 -32 9 -24 L8 3 H-8 Z" fill="${shirt}"/>
    <circle cy="-39" r="9" fill="#D9A47C"/>
    <path d="M-9 -40 Q-8 -51 2 -50 Q11 -48 9 -39 Q3 -45 -9 -40Z" fill="#4A3428"/>
  </g>`;

const leaf = (x, y, r, s, color) => `
  <g transform="translate(${x} ${y}) rotate(${r}) scale(${s})">
    <path d="M-24 0 Q0 -20 26 0 Q0 20 -24 0Z" fill="${color}"/>
    <path d="M-31 1 Q0 -3 24 0" stroke="#4C7F4A" stroke-width="2"/>
  </g>`;

const heart = (x, y, s, color) =>
    `<path transform="translate(${x} ${y}) scale(${s})" d="M0 8 C-14 -2 -8 -13 0 -6 C8 -13 14 -2 0 8Z" fill="${color}"/>`;

const HILLS = `
  <path d="M0 112 Q50 72 104 104 T240 88 V132 Q240 150 222 150 H18 Q0 150 0 132Z" fill="#A9D5B5"/>
  <path d="M0 128 Q70 100 136 124 T240 116 V132 Q240 150 222 150 H18 Q0 150 0 132Z" fill="#7FB994"/>`;

const METAPHOR_SCENES = {
    // El monstruo sigue ahí, pero la cuerda está en el suelo y las manos, libres.
    monster: scene("lavender", `
      <path d="M0 116 H92 L84 150 H18 Q0 150 0 132Z" fill="#8FBF9E"/>
      <path d="M240 116 H142 L150 150 H222 Q240 150 240 132Z" fill="#9A8FC4"/>
      <path d="M150 116 C142 70 156 36 188 36 C222 36 232 74 226 116Z" fill="#7E70B5"/>
      <path d="M166 44 L160 26 L176 37 M208 41 L219 25 L217 47" fill="#7E70B5" stroke="#7E70B5" stroke-width="4"/>
      <circle cx="176" cy="66" r="8" fill="#fff"/><circle cx="200" cy="66" r="8" fill="#fff"/>
      <circle cx="173" cy="67" r="3.5" fill="#2E2850"/><circle cx="197" cy="67" r="3.5" fill="#2E2850"/>
      <path d="M170 88 Q187 78 204 88 Q187 100 170 88Z" fill="#4B3F80"/>
      <path d="M176 85 l3 5 l3 -6 M192 84 l3 6 l3 -5" fill="#fff"/>
      <path d="M155 98 Q146 106 150 113" stroke="#7E70B5" stroke-width="9"/>
      <path d="M150 113 Q134 122 118 134 T88 113 Q76 109 66 113" stroke="#C08A4E" stroke-width="3.5"/>
      ${person(40, 95)}
      <path d="M31 73 L19 84 M49 73 L60 62" stroke="#4F8A9B" stroke-width="6"/>`),
    // Quien conduce mira al frente; el pasajero protesta en el asiento de atrás.
    bus: scene("sky", `
      <circle cx="206" cy="30" r="13" fill="#F2D48E"/>
      <path d="M150 116 L190 62 L230 116Z" fill="#A9D5B5"/>
      <path d="M0 116 H240 V132 Q240 150 222 150 H18 Q0 150 0 132Z" fill="#8593A3"/>
      <path d="M12 134 H40 M66 134 H94 M120 134 H148 M174 134 H202" stroke="#F4F1E6" stroke-width="3"/>
      <rect x="22" y="38" width="160" height="78" rx="14" fill="#E9A15F"/>
      <path d="M22 88 H182 V102 Q182 116 168 116 H36 Q22 116 22 102Z" fill="#D5823E"/>
      <rect x="32" y="48" width="40" height="34" rx="6" fill="#E8F3F8"/>
      <rect x="79" y="48" width="40" height="34" rx="6" fill="#E8F3F8"/>
      <path d="M126 54 Q126 48 132 48 H168 Q174 48 174 54 V82 H126Z" fill="#E8F3F8"/>
      <path d="M38 82 Q36 56 52 56 Q68 56 66 82Z" fill="#7E70B5"/>
      <circle cx="47" cy="66" r="2.5" fill="#fff"/><circle cx="58" cy="66" r="2.5" fill="#fff"/>
      <ellipse cx="53" cy="75" rx="5" ry="4" fill="#3B3168"/>
      <path d="M71 60 l7 -4 M72 67 h9 M71 74 l7 4" stroke="#7E70B5" stroke-width="2.5"/>
      <path d="M138 82 Q138 70 147 70 Q156 70 156 82Z" fill="#4F8A9B"/>
      <circle cx="148" cy="62" r="7.5" fill="#D9A47C"/>
      <path d="M140 62 Q140 53 149 54 Q156 55 155 60 Q147 57 140 62Z" fill="#4A3428"/>
      <path d="M154 76 L163 74 M166 67 L161 82" stroke="#3E5366" stroke-width="3"/>
      <circle cx="58" cy="117" r="12" fill="#3B4654"/><circle cx="58" cy="117" r="5" fill="#C9D2DB"/>
      <circle cx="148" cy="117" r="12" fill="#3B4654"/><circle cx="148" cy="117" r="5" fill="#C9D2DB"/>`)
};

const INTRO_SCENES = {
    compass: scene("sky", `
      <circle cx="198" cy="32" r="13" fill="#F2D48E"/>${HILLS}
      <circle cx="120" cy="74" r="42" fill="#C98F5B"/><circle cx="120" cy="74" r="35" fill="#FBF6E6"/>
      <path d="M120 44 v5 M120 99 v5 M90 74 h5 M145 74 h5" stroke="#8B7A66" stroke-width="3"/>
      <path d="M137 53 L125 79 L115 69Z" fill="#E07A5F"/><path d="M103 95 L115 69 L125 79Z" fill="#8FA3B5"/>
      <circle cx="120" cy="74" r="4" fill="#7A5230"/>`),
    values: scene("peach", `
      <g transform="rotate(-13 72 80)"><rect x="46" y="38" width="54" height="78" rx="9" fill="#fff"/><path d="M58 100 h30" stroke="#C9D8E8" stroke-width="5"/><path d="M73 52 l5 11 12 1 -9 8 3 12 -11 -7 -11 7 3 -12 -9 -8 12 -1Z" fill="#F2D48E"/></g>
      <g transform="rotate(13 168 80)"><rect x="140" y="38" width="54" height="78" rx="9" fill="#fff"/><path d="M152 100 h30" stroke="#C9D8E8" stroke-width="5"/>${leaf(168, 70, -35, 0.75, "#8CC79B")}</g>
      <rect x="90" y="26" width="60" height="90" rx="10" fill="#fff" stroke="#D9825F" stroke-width="3"/>
      ${heart(120, 62, 2, "#E07A5F")}<path d="M104 98 h32" stroke="#F1C3B1" stroke-width="5"/>`),
    path: scene("sage", `
      <path d="M150 104 L190 34 L232 104Z" fill="#8FA9BE"/><path d="M190 34 L178 55 L188 51 L195 57 L202 54Z" fill="#fff"/>${HILLS}
      <path d="M58 150 C80 126 150 134 134 116 C122 103 172 104 186 84" stroke="#F7E9C4" stroke-width="9"/>
      <path d="M190 34 V14 L207 20 L190 27" fill="#E07A5F" stroke="#7A5230" stroke-width="2.5"/>
      ${person(56, 110, "#D9825F")}`),
    leaf: scene("sky", `
      <path d="M0 58 Q60 44 120 58 T240 58 V132 Q240 150 222 150 H18 Q0 150 0 132Z" fill="#9CCBE6"/>
      <path d="M0 92 Q60 78 120 92 T240 92 V132 Q240 150 222 150 H18 Q0 150 0 132Z" fill="#7DB5D8"/>
      <path d="M24 76 q14 -7 28 0 M176 74 q14 -7 28 0 M88 130 q16 -7 32 0" stroke="#fff" stroke-width="3" opacity=".7"/>
      ${leaf(82, 84, -8, 1.25, "#A9D98C")}${leaf(168, 108, 9, 1, "#F2C879")}${leaf(192, 42, -14, 0.6, "#A9D98C")}`),
    lock: scene("lavender", `
      <path d="M62 78 L120 30 L178 78" stroke="#7E70B5" stroke-width="9"/>
      <path d="M76 72 H164 V116 Q164 124 156 124 H84 Q76 124 76 116Z" fill="#fff"/>
      <path d="M108 90 V82 a12 12 0 0 1 24 0 V90" stroke="#7A6A3A" stroke-width="5"/>
      <rect x="101" y="88" width="38" height="28" rx="6" fill="#F2C35E"/>
      <circle cx="120" cy="100" r="3.5" fill="#6B5312"/><path d="M120 101 v7" stroke="#6B5312" stroke-width="3"/>
      <path d="M40 124 H200" stroke="#A79BD4" stroke-width="4"/>${leaf(48, 108, -60, 0.6, "#8CC79B")}${leaf(192, 108, -120, 0.6, "#8CC79B")}`)
};

const EMPTY_SCENES = {
    values: scene("peach", `
      <rect x="54" y="20" width="38" height="56" rx="7" stroke="#D9825F" stroke-width="2.5" stroke-dasharray="6 6"/>
      <rect x="101" y="14" width="38" height="62" rx="7" fill="#fff" stroke="#D9825F" stroke-width="2.5"/>${heart(120, 45, 1.3, "#E07A5F")}
      <rect x="148" y="20" width="38" height="56" rx="7" stroke="#D9825F" stroke-width="2.5" stroke-dasharray="6 6"/>`, 90),
    path: scene("sage", `
      <path d="M0 72 Q60 48 124 66 T240 56 V72 Q240 90 222 90 H18 Q0 90 0 72Z" fill="#9BCBA8"/>
      <path d="M66 90 C86 74 122 80 140 60" stroke="#F7E9C4" stroke-width="8"/>
      <path d="M142 58 V24" stroke="#7A5230" stroke-width="4"/><path d="M130 22 H160 L169 30 L160 38 H130Z" fill="#E9A15F"/>`, 90),
    exposure: scene("lavender", `
      <path d="M46 78 V66 H82 V54 H118 V42 H154 V30 H194 V78Z" fill="#A79BD4"/>
      <path d="M46 66 H82 M82 54 H118 M118 42 H154 M154 30 H194" stroke="#7E70B5" stroke-width="4"/>
      <path d="M176 28 V8 L192 14 L176 20" fill="#E07A5F" stroke="#7A5230" stroke-width="2.5"/>${leaf(60, 58, -40, 0.35, "#8CC79B")}`, 90)
};

export const metaphorScene = (key) => METAPHOR_SCENES[key] || "";
export const introScene = (key) => INTRO_SCENES[key] || "";
export const emptyScene = (key) => EMPTY_SCENES[key] || "";
