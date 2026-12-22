"use strict";

// Escenas dibujadas con código (ver ASSETS_PENDIENTES.md). Todas son
// decorativas: el texto que las acompaña ya cuenta lo mismo.
// Las esquinas redondeadas las recorta .scene en style.css.

const scene = (tint, body, height = 150) => `
  <svg class="scene" viewBox="0 0 240 ${height}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false" fill="none" stroke-linecap="round" stroke-linejoin="round">
    <rect width="240" height="${height}" fill="var(--pastel-${tint})"/>${body}
  </svg>`;

/** Persona de pie; (x, y) es el suelo bajo sus pies. `arms` se dibuja con el color de la ropa. */
const person = (x, y, { shirt, shade, arms, hands }) => `
  <g transform="translate(${x} ${y})">
    <ellipse cy="1" rx="17" ry="3" fill="#2F4F46" opacity=".18"/>
    <path d="M-4 -24 L-6 -3 M4 -24 L7 -3" stroke="#41566B" stroke-width="7"/>
    <path d="M-7 -1 h-4 M8 -1 h4" stroke="#6B4A35" stroke-width="5"/>
    <path d="M0 -50 v-6" stroke="#C98F68" stroke-width="6"/>
    <path d="M-10 -44 Q-10 -51 -3 -51 H3 Q10 -51 10 -44 L9 -22 Q0 -19 -9 -22Z" fill="${shirt}"/>
    <path d="M4 -51 Q10 -51 10 -44 L9 -22 Q6 -21 3 -20.500Z" fill="${shade}"/>
    <path d="${arms}" stroke="${shirt}" stroke-width="6.5"/>
    ${hands.map(([hx, hy]) => `<circle cx="${hx}" cy="${hy}" r="3.5" fill="#DDA983"/>`).join("")}
    <circle cy="-64" r="10" fill="#DDA983"/>
    <path d="M-10.5 -62 C-13 -77 -3 -79 2 -77 C10 -77 13 -70 10.5 -64 C8 -65 6 -68 5 -70 C1 -66 -6 -66 -8 -67 C-9 -66 -9 -64 -10.5 -62Z" fill="#4A3428"/>
    <circle cx="1" cy="-63" r="1.3" fill="#3B2A20"/><circle cx="7" cy="-63" r="1.3" fill="#3B2A20"/>
    <path d="M1.5 -58.5 q2.5 2 5 0" stroke="#8E5539" stroke-width="1.4"/>
  </g>`;

const leaf = (x, y, r, s, [light, dark, vein]) => `
  <g transform="translate(${x} ${y}) rotate(${r}) scale(${s})">
    <path d="M-24 0 C-14 -17 8 -17 27 0 C8 17 -14 17 -24 0Z" fill="${light}"/>
    <path d="M-24 0 C-14 17 8 17 27 0Z" fill="${dark}"/>
    <path d="M-32 2 Q-26 0 -22 0 H22 M-10 0 l7 -7 M2 0 l7 -6 M-7 0 l7 7 M5 0 l7 6" stroke="${vein}" stroke-width="1.6"/>
  </g>`;
const GREEN = ["#A9D98C", "#8CC776", "#4C7F4A"];
const SAGE = ["#9AD2A6", "#7DBE8D", "#43825A"];
const AUTUMN = ["#F6CF8A", "#EBB662", "#A86E22"];

const heart = (x, y, s, color) => `
  <g transform="translate(${x} ${y}) scale(${s})">
    <path d="M0 10 C-14 1 -13 -9 -6 -9 C-2.5 -9 -0.5 -6.5 0 -5 C0.5 -6.5 2.5 -9 6 -9 C13 -9 14 1 0 10Z" fill="${color}"/>
    <path d="M-8.5 -2 Q-8.5 -5.5 -5.5 -6" stroke="#fff" stroke-width="1.6" opacity=".65"/>
  </g>`;

const cloud = (x, y, s) =>
    `<path transform="translate(${x} ${y}) scale(${s})" d="M-20 8 a8 8 0 0 1 2 -15 a12 12 0 0 1 22 -3 a9 9 0 0 1 14 9 a5 5 0 0 1 0 9Z" fill="#fff" opacity=".6"/>`;

const sun = (x, y) => `<circle cx="${x}" cy="${y}" r="20" fill="#F7D98B" opacity=".35"/><circle cx="${x}" cy="${y}" r="13" fill="#F5D07A"/>`;

const tree = (x, y, s) => `
  <g transform="translate(${x} ${y}) scale(${s})"><path d="M0 0 V-12" stroke="#8A6242" stroke-width="3"/>
    <path d="M0 -36 C9 -27 11 -17 8 -12 Q0 -7 -8 -12 C-11 -17 -9 -27 0 -36Z" fill="#6FAE86"/><path d="M0 -36 C9 -27 11 -17 8 -12 Q4 -9.5 0 -9.500Z" fill="#5E9C76"/></g>`;

const HILLS = `
  <path d="M0 98 Q46 70 96 94 T240 78 V150 H0Z" fill="#BFE0C6"/>
  <path d="M0 116 Q56 88 118 112 T240 104 V150 H0Z" fill="#9CCDA9"/>
  <path d="M0 132 Q70 112 140 130 T240 126 V150 H0Z" fill="#7FBA93"/>`;

const METAPHOR_SCENES = {
    // El monstruo sigue ahí, pero la cuerda está en el suelo y las manos, libres.
    monster: scene("lavender", `
      ${cloud(108, 34, 0.9)}
      <path d="M0 106 L34 72 L62 100 L96 64 L128 98 L160 74 L240 112 V150 H0Z" fill="#A99ED8" opacity=".35"/>
      <path d="M0 118 H90 Q97 118 95 125 L87 150 H0Z" fill="#B99A76"/><path d="M0 116 H91 Q99 116 96 123 Q88 130 80 124 Q70 131 60 125 Q48 131 38 125 Q24 131 14 125 Q6 129 0 125Z" fill="#86BC93"/>
      <path d="M240 118 H146 Q139 118 141 125 L149 150 H240Z" fill="#8F82BE"/><path d="M240 116 H145 Q137 116 140 123 Q148 130 156 124 Q166 131 176 125 Q188 131 198 125 Q212 131 222 125 Q232 129 240 125Z" fill="#B0A4DC"/>
      <path d="M169 52 C160 46 154 36 157 25 C164 33 172 37 180 41Z" fill="#F3E3BE"/><path d="M209 52 C218 46 224 36 221 25 C214 33 206 37 198 41Z" fill="#F3E3BE"/>
      <path d="M150 118 C144 96 148 40 189 40 C230 40 234 96 228 118 Q221 111 215 118 Q208 111 202 118 Q195 111 189 118 Q182 111 176 118 Q169 111 163 118 Q156 111 150 118Z" fill="#8577BF"/>
      <path d="M207 44 C230 54 233 98 228 118 Q221 111 215 118 Q220 78 207 44Z" fill="#7365AD"/>
      <path d="M170 116 C166 98 174 92 189 92 C204 92 212 98 208 116 L202 118 Q195 111 189 118 Q182 111 176 118Z" fill="#A79BDA"/>
      <circle cx="178" cy="62" r="9" fill="#fff"/><circle cx="201" cy="62" r="9" fill="#fff"/>
      <circle cx="175" cy="64" r="4.5" fill="#2E2850"/><circle cx="198" cy="64" r="4.5" fill="#2E2850"/>
      <circle cx="173.5" cy="62.5" r="1.4" fill="#fff"/><circle cx="196.5" cy="62.5" r="1.4" fill="#fff"/>
      <path d="M168 50 Q176 47 184 52 M195 52 Q203 47 211 50" stroke="#5B4D96" stroke-width="3"/>
      <path d="M172 77 Q189 73 206 77 Q203 90 189 90 Q175 90 172 77Z" fill="#473A7A"/>
      <path d="M178 76 l3 5.5 l3.5 -6 M194 75.5 l3.5 6 l3 -5.5" fill="#fff"/><path d="M181 87 Q189 81 197 87 Q189 92 181 87Z" fill="#E08A8A"/>
      <path d="M157 88 C146 92 143 102 146 110" stroke="#7365AD" stroke-width="10"/>
      <path d="M146 112 C139 128 126 140 114 138 C101 136 99 119 90 117 C80 115 76 121 66 119 C60 118 60 114 66 113 C73 112 75 117 70 119" stroke="#A9743C" stroke-width="4"/>
      <path d="M146 112 C139 128 126 140 114 138 C101 136 99 119 90 117 C80 115 76 121 66 119" stroke="#D3A266" stroke-width="1.6" stroke-dasharray="3 5"/>
      ${person(36, 117, { shirt: "#4F93A5", shade: "#417F90", arms: "M-8 -45 L-19 -34 M8 -45 L20 -55", hands: [[-21, -32], [22, -57]] })}`),
    // Quien conduce mira al frente; el pasajero protesta en el asiento de atrás.
    bus: scene("sky", `
      ${sun(212, 28)}${cloud(40, 24, 0.8)}${cloud(150, 20, 0.6)}
      <path d="M0 92 Q60 66 120 88 T240 72 V150 H0Z" fill="#BFE0C6"/><path d="M0 106 Q70 86 140 102 T240 94 V150 H0Z" fill="#9CCDA9"/>
      ${tree(214, 104, 1)}${tree(228, 108, 0.75)}${tree(10, 106, 0.85)}
      <path d="M0 116 H240 V150 H0Z" fill="#8B98A8"/><path d="M0 116 H240" stroke="#A7B2BF" stroke-width="3"/>
      <path d="M10 138 H36 M62 138 H88 M114 138 H140 M166 138 H192 M218 138 H240" stroke="#F4F1E6" stroke-width="3"/>
      <ellipse cx="106" cy="128" rx="88" ry="4" fill="#3B4654" opacity=".25"/>
      <path d="M24 50 Q24 34 40 34 H166 Q184 34 188 52 L194 86 Q195 90 195 94 V108 Q195 116 187 116 H32 Q24 116 24 108Z" fill="#EFAE6B"/>
      <path d="M24 90 H195 V108 Q195 116 187 116 H32 Q24 116 24 108Z" fill="#DD8B47"/><path d="M24 90 H195" stroke="#FBE3C2" stroke-width="3.5"/>
      <path d="M40 38.5 H164" stroke="#FBD9AE" stroke-width="3"/>
      <rect x="33" y="47" width="42" height="35" rx="7" fill="#EAF5F9"/><rect x="82" y="47" width="42" height="35" rx="7" fill="#EAF5F9"/>
      <path d="M131 54 Q131 47 138 47 H172 Q179 47 180.5 54 L185 82 H131Z" fill="#EAF5F9"/>
      <path d="M106 78 L116 57 M113 79 L120 64" stroke="#fff" stroke-width="3"/>
      <path d="M41 58 l-2 -8 l7 4 M60 58 l2 -8 l-7 4" fill="#F3E3BE"/>
      <path d="M36 82 C35 64 40 53 50.5 53 C61 53 66 64 65 82Z" fill="#8577BF"/>
      <circle cx="46" cy="63" r="3.5" fill="#fff"/><circle cx="56" cy="63" r="3.5" fill="#fff"/><circle cx="47" cy="63.5" r="1.7" fill="#2E2850"/><circle cx="57" cy="63.5" r="1.7" fill="#2E2850"/>
      <ellipse cx="51.5" cy="73.5" rx="5" ry="4.5" fill="#473A7A"/><path d="M48.5 76 q3 -2.5 6 0" stroke="#E08A8A" stroke-width="2"/>
      <path d="M88 60 q4 -3 0 -7 M93 66 q7 -6 1 -15" stroke="#8577BF" stroke-width="2.5"/>
      <path d="M140 82 Q139 70 149 70 Q160 70 160 82Z" fill="#4F93A5"/><path d="M155 75 L168 73" stroke="#4F93A5" stroke-width="5"/><circle cx="169" cy="73" r="3" fill="#DDA983"/>
      <path d="M173 65 L168 82" stroke="#41566B" stroke-width="3.5"/>
      <circle cx="150" cy="62" r="8" fill="#DDA983"/><path d="M141.5 63 C140 52 149 51 153 52 C159 52 160 58 158 60 C155 60 154 58 153 57 C150 60 146 60 144 60Z" fill="#4A3428"/>
      <circle cx="155" cy="62.5" r="1.2" fill="#3B2A20"/><path d="M152.5 66.5 q2 1.5 4 0" stroke="#8E5539" stroke-width="1.3"/>
      <circle cx="191" cy="98" r="3.5" fill="#FFF1B8"/><path d="M24 102 h5" stroke="#C4573B" stroke-width="5"/>
      ${[62, 156].map(x => `<circle cx="${x}" cy="116" r="14" fill="#3B4654"/><circle cx="${x}" cy="116" r="7" fill="#D5DDE4"/><circle cx="${x}" cy="116" r="2.5" fill="#8593A3"/>`).join("")}`)
};

const INTRO_SCENES = {
    compass: scene("sky", `
      ${sun(204, 30)}${cloud(44, 34, 1)}${cloud(178, 58, 0.6)}${HILLS}
      ${tree(26, 118, 1)}${tree(42, 122, 0.75)}${tree(212, 116, 0.9)}
      <ellipse cx="120" cy="128" rx="38" ry="5" fill="#2F4F46" opacity=".2"/>
      <circle cx="120" cy="33" r="8" stroke="#B9824F" stroke-width="4"/><rect x="114" y="37" width="12" height="9" rx="3" fill="#A06B3D"/>
      <circle cx="120" cy="84" r="43" fill="#B9824F"/><circle cx="120" cy="84" r="39" fill="#D9A873"/><circle cx="120" cy="84" r="33" fill="#FDF8E9"/>
      <path d="M120 56 v6 M120 106 v6 M92 84 h6 M142 84 h6" stroke="#8B7A66" stroke-width="3"/><path d="M100 64 l2 2 M140 64 l-2 2 M100 104 l2 -2 M140 104 l-2 -2" stroke="#CDBFA8" stroke-width="2.5"/>
      <path d="M137 62 L125.5 89 L120 84Z" fill="#C9583D"/><path d="M137 62 L114.5 79 L120 84Z" fill="#E98A70"/>
      <path d="M103 106 L114.5 79 L120 84Z" fill="#A9BACA"/><path d="M103 106 L125.5 89 L120 84Z" fill="#8398AC"/>
      <circle cx="120" cy="84" r="4.5" fill="#7A5230"/><circle cx="119" cy="83" r="1.5" fill="#E8C9A0"/>
      <path d="M94 72 Q100 58 114 55" stroke="#fff" stroke-width="3" opacity=".8"/>`),
    values: scene("peach", `
      <circle cx="120" cy="76" r="60" fill="#fff" opacity=".35"/>
      <ellipse cx="120" cy="130" rx="66" ry="5" fill="#8A4A32" opacity=".14"/>
      <g transform="rotate(-14 78 124)"><rect x="50" y="42" width="54" height="80" rx="9" fill="#fff"/><rect x="55" y="47" width="44" height="46" rx="6" fill="#FBF0CF"/><path d="M77 55 l4.6 9.6 10.4 1.3 -7.7 7.2 2 10.3 -9.3 -5.1 -9.3 5.1 2 -10.3 -7.7 -7.2 10.4 -1.300Z" fill="#F2C35E"/><path d="M62 104 h30 M67 112 h20" stroke="#D9DEE6" stroke-width="4"/></g>
      <g transform="rotate(14 162 124)"><rect x="136" y="42" width="54" height="80" rx="9" fill="#fff"/><rect x="141" y="47" width="44" height="46" rx="6" fill="#DDF0E6"/>${leaf(163, 70, -35, 0.62, SAGE)}<path d="M148 104 h30 M153 112 h20" stroke="#D9DEE6" stroke-width="4"/></g>
      <rect x="89" y="27" width="62" height="96" rx="10" fill="#8A4A32" opacity=".12"/>
      <rect x="89" y="23" width="62" height="96" rx="10" fill="#fff" stroke="#E39A7C" stroke-width="2.5"/><rect x="95" y="29" width="50" height="56" rx="7" fill="#FCE4D8"/>
      ${heart(120, 57, 1.75, "#E0765A")}<path d="M103 97 h34" stroke="#E9B09A" stroke-width="5"/><path d="M108 107 h24" stroke="#F1D3C6" stroke-width="4"/>
      <path d="M44 34 v8 M40 38 h8 M202 28 v8 M198 32 h8" stroke="#E9A48F" stroke-width="2.5"/>`),
    path: scene("sage", `
      ${sun(38, 32)}${cloud(108, 28, 0.8)}
      <path d="M92 110 L138 56 L180 110Z" fill="#B9CCD6"/><path d="M126 118 L184 32 L246 118Z" fill="#8FA9BE"/><path d="M184 32 L246 118 H196 L190 66Z" fill="#7C97AE"/>
      <path d="M184 32 L169 54 L177 52 L183 59 L190 52 L200 54Z" fill="#fff"/>
      <path d="M0 104 Q56 78 116 100 T240 96 V150 H0Z" fill="#A9D5B5"/>
      <path d="M0 122 Q70 102 140 120 T240 116 V150 H0Z" fill="#86BF99"/>
      <path d="M92 150 C104 136 176 138 164 124 C154 113 138 112 152 104 C160 100 168 100 172 97 C164 99 146 99 138 105 C122 116 142 120 142 127 C142 135 74 134 60 150Z" fill="#F8EBC8"/>
      <path d="M184 32 V13" stroke="#7A5230" stroke-width="2.5"/><path d="M185 13 Q193 9 199 14 Q205 18 211 14 V24 Q205 28 199 24 Q193 20 185 24Z" fill="#E0765A"/>
      ${tree(214, 122, 0.95)}${tree(228, 126, 0.7)}${tree(16, 120, 0.9)}
      ${person(62, 140, { shirt: "#E08C69", shade: "#CC7551", arms: "M-8 -45 L-13 -31 M8 -45 L19 -41", hands: [[-13, -28], [22, -42]] })}`),
    leaf: scene("sky", `
      ${sun(38, 28)}${cloud(120, 24, 0.9)}
      <path d="M0 62 Q50 40 110 56 T240 46 V90 H0Z" fill="#A9D5B5"/>${tree(206, 56, 0.8)}${tree(222, 56, 0.6)}${tree(18, 62, 0.75)}
      <path d="M0 66 Q60 58 120 66 T240 64 V150 H0Z" fill="#A6D2EA"/><path d="M0 90 Q60 78 120 90 T240 88 V150 H0Z" fill="#8AC0E0"/><path d="M0 118 Q60 106 120 118 T240 116 V150 H0Z" fill="#72AED3"/>
      <path d="M22 78 q10 -4 20 0 M158 76 q10 -4 20 0 M196 102 q12 -5 24 0 M18 112 q10 -4 20 0 M112 138 q13 -5 26 0" stroke="#fff" stroke-width="2.5" opacity=".75"/>
      <ellipse cx="88" cy="103" rx="38" ry="5" fill="#3F7FA8" opacity=".25"/><ellipse cx="172" cy="131" rx="30" ry="4" fill="#3F7FA8" opacity=".25"/>
      ${leaf(86, 93, -7, 1.3, GREEN)}${leaf(170, 123, 7, 1, AUTUMN)}${leaf(136, 72, -10, 0.6, SAGE)}`),
    lock: scene("lavender", `
      ${cloud(42, 32, 0.8)}${cloud(204, 42, 0.7)}
      <path d="M0 122 Q70 106 130 118 T240 114 V150 H0Z" fill="#A9D5B5"/>
      ${tree(34, 124, 1.1)}${tree(206, 122, 1.2)}
      <path d="M150 34 H162 V56 L150 46Z" fill="#8F82BE"/>
      <path d="M74 66 L120 30 L166 66 V120 Q166 126 160 126 H80 Q74 126 74 120Z" fill="#FFFDF8"/><path d="M74 118 H166 V120 Q166 126 160 126 H80 Q74 126 74 120Z" fill="#E5DFF2"/>
      <path d="M64 70 L120 26 L176 70" stroke="#8577BF" stroke-width="10"/><path d="M66 66 L120 23.5 L174 66" stroke="#A79BDA" stroke-width="2.5"/>
      <path d="M109 84 V75 a11 11 0 0 1 22 0 V84" stroke="#A7884A" stroke-width="5"/>
      <rect x="100" y="82" width="40" height="30" rx="7" fill="#F2C35E"/><path d="M100 103 H140 V105 Q140 112 133 112 H107 Q100 112 100 105Z" fill="#E0AC41"/>
      <circle cx="120" cy="94" r="4" fill="#6B5312"/><path d="M120 95 v7" stroke="#6B5312" stroke-width="3"/>`)
};

const EMPTY_SCENES = {
    values: scene("peach", `
      <rect x="52" y="22" width="38" height="52" rx="7" fill="#fff" fill-opacity=".3" stroke="#E39A7C" stroke-width="2" stroke-dasharray="5 5"/>
      <rect x="150" y="22" width="38" height="52" rx="7" fill="#fff" fill-opacity=".3" stroke="#E39A7C" stroke-width="2" stroke-dasharray="5 5"/>
      <rect x="99" y="12" width="42" height="66" rx="8" fill="#fff" stroke="#E39A7C" stroke-width="2"/><rect x="104" y="17" width="32" height="38" rx="5" fill="#FCE4D8"/>
      ${heart(120, 36, 1.15, "#E0765A")}<path d="M110 65 h20" stroke="#E9B09A" stroke-width="4"/>`, 90),
    path: scene("sage", `
      ${sun(44, 26)}${cloud(196, 22, 0.7)}
      <path d="M0 60 Q56 40 120 56 T240 46 V90 H0Z" fill="#B7DCC1"/><path d="M0 74 Q70 56 136 70 T240 64 V90 H0Z" fill="#8FC5A1"/>
      <path d="M96 90 C104 80 140 82 142 69 C134 78 80 78 70 90Z" fill="#F8EBC8"/>${tree(206, 68, 0.8)}${tree(26, 72, 0.7)}
      <path d="M150 70 V24" stroke="#8A6242" stroke-width="4"/><path d="M138 25 H170 L178 32 L170 39 H138Z" fill="#EFAE6B"/><path d="M146 32 h20" stroke="#B9743A" stroke-width="2.5"/>`, 90),
    exposure: scene("lavender", `
      ${cloud(62, 24, 0.7)}
      <path d="M48 80 V68 H84 V56 H120 V44 H156 V32 H196 V90 H48Z" fill="#A79BDA"/><path d="M84 68 V90 M120 56 V90 M156 44 V90" stroke="#978AD0" stroke-width="2"/>
      <path d="M48 67 H84 M84 55 H120 M120 43 H156 M156 31 H196" stroke="#8577BF" stroke-width="4"/>
      <path d="M178 29 V8" stroke="#7A5230" stroke-width="2.5"/><path d="M179 8 Q184 5 189 8 Q193 11 198 8 V17 Q193 20 189 17 Q184 14 179 17Z" fill="#E0765A"/>
      <path d="M66 65 V56" stroke="#43825A" stroke-width="2.5"/><path d="M66 58 C60 58 57 54 57 50 C63 50 66 53 66 58Z M66 56 C72 56 75 52 75 47 C69 47 66 51 66 56Z" fill="#7DBE8D"/>`, 90)
};

export const metaphorScene = (key) => METAPHOR_SCENES[key] || "";
export const introScene = (key) => INTRO_SCENES[key] || "";
export const emptyScene = (key) => EMPTY_SCENES[key] || "";
