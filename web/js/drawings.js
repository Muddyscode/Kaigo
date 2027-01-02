/* Kaigo's own pictures: a street at night that comes on. Every scene is drawn here from the same few
   parts, in flat colour. `data-on` lights a scene, --d says how late each light comes, and
   css/street.css does the rest. */

import { html } from "./html.js";

const later = (ms) => `--d:${ms}ms`;
const MARK = "M0 0H116V146L253 0H385L234 176L385 325L234 482H96L234 331L147 247C116 241 124 285 193 331L146 375H0Z";

/* ---------- Parts ---------- */

/** A window. `d` is how long after the switch it comes on, so a street never lights all at once. */
function pane(x, y, w, h, d = 0, kind = "plain") {
  return html`<g style="${later(d)}">
    <rect class="win ${kind}" x="${x}" y="${y}" width="${w}" height="${h}"/>
    ${kind === "fan" && html`<path class="inside" d="M${x + w / 2} ${y}v${h * 0.28}M${x + w * 0.14} ${y + h * 0.34}h${w * 0.72}"/>`}
    ${kind === "drape" && html`<path class="cloth" d="M${x} ${y}h${w * 0.36}c0 ${h * 0.45} ${-w * 0.16} ${h * 0.7} ${-w * 0.36} ${h * 0.86}zM${x + w} ${y}h${-w * 0.36}c0 ${h * 0.45} ${w * 0.16} ${h * 0.7} ${w * 0.36} ${h * 0.86}z"/>`}
    ${kind === "person" && html`<path class="cloth" d="M${x + w * 0.5} ${y + h * 0.3}a${w * 0.13} ${w * 0.15} 0 01${w * 0.13} ${w * 0.15}c0 ${w * 0.1} ${-w * 0.03} ${w * 0.14} ${-w * 0.05} ${w * 0.17}c${w * 0.14} ${h * 0.05} ${w * 0.2} ${h * 0.14} ${w * 0.2} ${h * 0.3}v${h * 0.1}h${-w * 0.56}v${-h * 0.1}c0 ${-h * 0.16} ${w * 0.06} ${-h * 0.25} ${w * 0.2} ${-h * 0.3}c${-w * 0.02} ${-w * 0.03} ${-w * 0.05} ${-w * 0.07} ${-w * 0.05} ${-w * 0.17}a${w * 0.13} ${w * 0.15} 0 01${w * 0.13} ${-w * 0.15}z"/>`}
    <path class="bars" d="M${x + w / 2} ${y}v${h}M${x} ${y + h / 2}h${w}"/>
  </g>`;
}

/** The black water tank on its stand that every compound has. */
const waterTank = (x, y) => html`
  <path d="M${x + 4} ${y + 26}v20M${x + 24} ${y + 26}v20M${x + 4} ${y + 36}l20 10M${x + 24} ${y + 36}l-20 10" stroke="#2b3d63" stroke-width="2"/>
  <path d="M${x} ${y + 5}l5-5h18l5 5v21H${x}z" fill="#050b18"/>
  <path d="M${x} ${y + 12}h28M${x} ${y + 19}h28" stroke="#22345a" stroke-width="1.5"/>`;

/** A dish for the match */
const dish = (x, y) => html`<path d="M${x} ${y}v-9" stroke="#3c5591" stroke-width="2"/><path d="M${x - 9} ${y - 20}a13 13 0 0016 14z" fill="#8fa0c6"/><path d="M${x - 1} ${y - 13}l7-7" stroke="#8fa0c6" stroke-width="1.5"/>`;

/** A small generator. It shakes while the street is on. */
const gen = (x, y) => html`<g class="gen">
    <path d="M${x + 36} ${y + 6}h7v-9" stroke="#050b18" stroke-width="3.5" fill="none"/>
    <path d="M${x - 2} ${y + 21}h41" stroke="#050b18" stroke-width="3.5"/>
    <path d="M${x} ${y}h36v20h-36z" fill="#ff6a00"/>
    <path d="M${x + 4} ${y - 4}h28v4h-28z" fill="#b84c00"/>
    <path d="M${x + 5} ${y + 5}h14v10h-14z" fill="#0d1e3f"/>
    <path class="lamp" d="M${x + 24} ${y + 7}h7v6h-7z"/>
  </g>`;

const pole = (x, top = 150) => html`<g stroke="#1e2f55" fill="none">
    <path d="M${x} ${top}V430" stroke-width="5"/>
    <path d="M${x - 24} ${top + 14}h48M${x - 18} ${top + 30}h36" stroke-width="3.5"/>
  </g>`;

/** Where NEPA's light comes from, when it comes */
const transformer = (x, y) => html`
  <path d="M${x - 16} ${y + 36}h74M${x - 8} ${y + 36}v88M${x + 50} ${y + 36}v88" stroke="#1e2f55" stroke-width="5"/>
  <path d="M${x} ${y}h42v35h-42z" fill="#33466f"/>
  <path d="M${x + 7} ${y + 5}v25M${x + 14} ${y + 5}v25M${x + 21} ${y + 5}v25M${x + 28} ${y + 5}v25M${x + 35} ${y + 5}v25" stroke="#24365c" stroke-width="2.5"/>
  <path d="M${x + 8} ${y}v-8M${x + 21} ${y}v-8M${x + 34} ${y}v-8" stroke="#4c6292" stroke-width="4"/>`;

const wheel = (x, y, r = 10) => html`<g class="wheel" style="transform-origin:${x}px ${y}px">
    <circle cx="${x}" cy="${y}" r="${r}" fill="#03070f"/>
    <circle cx="${x}" cy="${y}" r="${r * 0.45}" fill="#8f9dbd"/>
    <path d="M${x - r * 0.4} ${y}h${r * 0.8}M${x} ${y - r * 0.4}v${r * 0.8}" stroke="#03070f" stroke-width="1.5"/>
  </g>`;

/** The Kaigo tanker from the side, 150 by 66 */
const tanker = (moving) => html`<g class="tanker" data-moving="${Boolean(moving)}">
    <path class="beam" d="M146 42L262 27V68L146 50z"/><path class="beam" d="M146 43L204 35V60L146 49z"/>
    <path d="M2 50h136v5H2z" fill="#03070f"/>
    <path d="M17 8h64c12 0 17 8 17 20s-5 20-17 20H17C5 48 0 40 0 28S5 8 17 8z" fill="#0047ab"/>
    <path d="M17 8h64c7 0 12 3 14 8H3c2-5 7-8 14-8z" fill="#2a6bc9"/>
    <path d="M3 40h92" stroke="#39ff14" stroke-width="3"/>
    <path transform="translate(16 17) scale(.042)" fill="#f4f4f6" d="${MARK}"/>
    <text x="38" y="33" fill="#f4f4f6" font-size="17" class="brand-text" textLength="48" lengthAdjust="spacingAndGlyphs">Kaigo</text>
    <path d="M102 12h22c5 0 8 3 10 8l7 15c4 1 6 4 6 8v8h-45z" fill="#ff6a00"/>
    <path d="M112 17h12c3 0 5 2 6 5l5 12h-23z" fill="#0d1e3f"/>
    <path class="lamp" d="M142 41h5v6h-5z"/>
    ${[20, 42, 122].map((x) => wheel(x, 55))}
  </g>`;

/** A danfo, with its slogan */
const danfo = (x, y) => html`<g transform="translate(${x} ${y})">
    <path d="M6 2h92c8 0 13 5 16 13l5 13c4 1 6 4 6 9v13H0V9c0-4 2-7 6-7z" fill="#d79a12"/>
    <path d="M0 29h121M0 35h124" stroke="#0a0f1c" stroke-width="2.5"/>
    <path d="M7 8h20v15H7zM31 8h20v15H31zM55 8h20v15H55zM80 8h17c5 0 8 4 10 9l2 6H80z" fill="#16233f"/>
    <path d="M77.5 5v44" stroke="#9c6e08" stroke-width="1.5"/>
    <text x="35" y="45.5" font-size="8" font-weight="700" textLength="52" fill="#0a0f1c">NO SHAKING</text>
    <path d="M120 38h5v7h-5z" fill="#fff3cf"/>
    ${wheel(24, 51, 8.5)}${wheel(98, 51, 8.5)}
  </g>`;

const wall = (x, y, text) => html`<text x="${x}" y="${y}" font-size="16" font-weight="700" letter-spacing=".6" class="paint">${text}</text>`;
/** Light on the ground, in three flat steps */
const pool = (x, y, w, h) => html`<g class="glow" fill="#ffc85a">${[1, 0.72, 0.45].map((size) => html`<ellipse cx="${x}" cy="${y}" rx="${w * size}" ry="${h * size}" opacity=".07"/>`)}</g>`;

/* ---------- Scenes ---------- */

const KINDS = ["plain", "drape", "fan", "plain", "tv", "person", "plain", "drape"];

/** The street on the home page. The middle 640 units are all that a phone shows. */
export const street = () => html`<svg viewBox="0 0 1600 470" preserveAspectRatio="xMidYMax slice" class="scene" aria-hidden="true">
  <!-- Far houses, without light whoever is supplying -->
  <path d="M0 330h70v-34h60v20h50v-60h70v50h90v-30h60v44h80v-70h50v26h70v-40h60v64h110v-44h70v20h60v-56h90v70h80v-34h60v20h70v-50h80v60h90v-36h60v26h50v-40h80v60h90v120H0z" fill="#0a1530"/>
  ${pool(800, 428, 760, 120)}

  <!-- Wires sag from pole to pole, with a nest of illegal ones in between -->
  <g fill="none" stroke="#1e2f55" stroke-width="1.8">
    <path d="M-40 168Q110 214 268 164Q480 226 716 164Q950 226 1194 164Q1400 220 1640 166"/>
    <path d="M-40 184Q110 236 268 180Q480 244 716 180Q950 244 1194 180Q1400 238 1640 184"/>
    <path d="M716 178Q640 230 600 262M716 178Q770 260 826 300M1194 178Q1130 220 1080 214" stroke-width="1.2"/>
  </g>

  <!-- A block of flats, with the washing out -->
  <path d="M36 196h196v234H36z" fill="#16264a"/><path d="M28 186h212v10H28z" fill="#22355f"/>
  ${waterTank(52, 140)}${dish(190, 186)}
  ${[0, 1, 2].map((floor) => html`
    ${[0, 1, 2, 3].map((n) => pane(52 + n * 46, 214 + floor * 70, 26, 30, floor * 130 + n * 210 + 200, KINDS[(floor * 3 + n) % 8]))}
    <path d="M36 ${258 + floor * 70}h196M36 ${250 + floor * 70}h196" stroke="#2b4274" stroke-width="2.5"/>`)}
  <path d="M60 320h13v17h-13zM78 320h9v22h-9zM92 320h15v14h-15zM150 250h14v19h-14zM169 250h10v14h-10z" fill="#3a5288"/>

  <!-- A bungalow with a zinc roof -->
  <path d="M284 352l24-46h150l24 46z" fill="#41321f"/>
  <path d="M300 352l20-46M330 352l12-46M362 352l6-46M396 352v-46M428 352l-8-46M458 352l-16-46" stroke="#2d2215" stroke-width="2.5"/>
  <path d="M296 352h174v78H296z" fill="#1a2c55"/>
  ${pane(312, 368, 30, 28, 420, "drape")}${pane(420, 366, 30, 28, 760, "tv")}
  <path d="M366 370h32v60h-32z" fill="#0b1731"/>

  <!-- The duplex with the fence, and the notice half of Lagos has painted on it -->
  <path d="M524 226h168v204H524z" fill="#1b2f5c"/><path d="M512 226l84-44 108 44z" fill="#4a2b22"/>
  ${pane(542, 244, 34, 40, 80, "drape")}${pane(592, 244, 34, 40, 240, "fan")}${pane(642, 244, 34, 40, 520, "person")}
  ${pane(542, 318, 34, 40, 0, "tv")}${pane(592, 318, 34, 40, 340)}${pane(642, 318, 34, 40, 160, "drape")}
  <path d="M524 302h168" stroke="#31497f" stroke-width="4"/>
  <path d="M496 368h146v62H496z" fill="#2a3f70"/><path d="M496 368h146" stroke="#3c5591" stroke-width="4"/>
  ${wall(505, 394, "THIS HOUSE IS")}${wall(505, 414, "NOT FOR SALE")}
  <g stroke="#0047ab" stroke-width="3" fill="#0b2a66"><path d="M644 370h48v60h-48z"/><path d="M668 370v60M644 390h48M644 410h48" stroke-width="1.6"/></g>
  ${gen(434, 407)}

  ${pole(268)}${pole(716)}${transformer(728, 306)}

  <!-- The shop at the corner -->
  <path d="M806 330h130v100H806z" fill="#24365f"/><path d="M798 352l10-26h126l10 26z" fill="#ff6a00"/>
  <path d="M822 326l-6 26h18l3-26zM854 326l-2 26h18v-26zM886 326l3 26h18l-5-26z" fill="#f4f4f6"/>
  <path class="sign" d="M814 300h114v22H814z"/><text x="871" y="315" text-anchor="middle" font-size="11.5" font-weight="700" class="sign-text">MAMA BISI STORES</text>
  <g style="${later(640)}"><path class="win" d="M818 362h76v40h-76z"/><path class="bars" d="M818 382h76M837 362v40M856 362v40M875 362v40"/></g>
  <path d="M902 364h24v66h-24z" fill="#0b1731"/>

  <!-- Taller flats -->
  <path d="M976 134h176v296H976z" fill="#14244a"/><path d="M968 124h192v10H968z" fill="#22355f"/>
  ${waterTank(1100, 78)}${dish(1012, 124)}${dish(1060, 124)}
  ${[0, 1, 2, 3].map((floor) => html`
    ${[0, 1, 2].map((n) => pane(994 + n * 52, 152 + floor * 68, 34, 34, floor * 170 + n * 260 + 120, KINDS[(floor * 2 + n * 3) % 8]))}
    <path d="M976 ${200 + floor * 68}h176M976 ${192 + floor * 68}h176" stroke="#2b4274" stroke-width="2.5"/>`)}
  <path d="M1052 260h12v18h-12zM1068 260h16v13h-16z" fill="#3a5288"/>
  ${pole(1194)}

  <path d="M1222 356l20-38h140l20 38z" fill="#33405e"/><path d="M1232 356h160v74h-160z" fill="#1a2c55"/>
  ${pane(1248, 372, 28, 26, 900)}${pane(1346, 372, 28, 26, 560, "fan")}

  <!-- The one that is always still building -->
  <path d="M1430 300h140v130h-140z" fill="#1a2746"/><path d="M1422 292h156v8h-156z" fill="#2c3d66"/>
  <path d="M1440 292v-62M1484 292v-62M1528 292v-62M1562 292v-62" stroke="#2c3d66" stroke-width="9"/>
  <path d="M1437 230v-20M1443 230v-26M1481 230v-22M1487 230v-16M1525 230v-26M1531 230v-18M1559 230v-20M1565 230v-24" stroke="#5a4634" stroke-width="1.8"/>
  ${pane(1448, 328, 30, 36, 980)}<path d="M1506 328h34v36h-34z" fill="#0b1731"/>

  <path d="M0 430h1600v40H0z" fill="#0b1224"/><path d="M0 430h1600" stroke="#26365c" stroke-width="3"/>
  <path d="M10 452h1600" stroke="#33466f" stroke-width="2.5" stroke-dasharray="34 40"/>
  ${danfo(1262, 380)}
  <g class="drive-in"><g transform="translate(716 396)">${tanker(true)}</g></g>
</svg>`;

/** How far the truck has come, in this drawing's own units */
const SPOT = { ACCEPTED: 64, IN_PROGRESS: 176, DELIVERED: 232 };

/** One order, from the filling station to the gate. Drawn once: after that setTrip moves it, so the
 *  truck drives from where it was. */
export const trip = (status) => html`<svg viewBox="0 0 520 250" class="scene trip" aria-hidden="true" ${tripState(status)}>
  <path d="M0 160h50v-22h40v12h40v-34h40v26h60v-20h40v30h50v-44h34v20h60v-30h50v40h56v10h46v-36h70v24h50v-50h60v62h80v-30h60v20h90v-44h70v36h120v-20h74v120H0z" fill="#0a1530"/>
  <g class="station">
    <path d="M0 84h132v20H0z" fill="#0047ab"/><path d="M0 101h132v4H0z" fill="#39ff14"/>
    <text x="14" y="98" font-size="12" fill="#f4f4f6" class="brand-text">Kaigo</text>
    <path d="M30 104v106M116 104v106" stroke="#2b3d63" stroke-width="6"/>
    <path class="canopy" d="M26 106h86l22 104H4z"/>
    <path d="M3 164h22v46H3z" fill="#f4f4f6"/><path d="M7 170h14v11H7z" fill="#0d1e3f"/>
  </g>
  ${[176, 236, 296].map((x, n) => html`<g class="streetlight" style="${later(n * 380)}">
    <path d="M${x} 210v-106h20" stroke="#2b3d63" stroke-width="4" fill="none"/>
    <path class="cone" d="M${x + 14} 108h14l26 102h-66z"/><path class="lamp" d="M${x + 12} 102h18v6h-18z"/>
  </g>`)}
  ${pool(440, 206, 130, 44)}
  <path d="M378 92h124v118H378z" fill="#1b2f5c"/><path d="M368 92l62-34 82 34z" fill="#4a2b22"/>
  ${pane(392, 106, 26, 30, 0, "drape")}${pane(428, 106, 26, 30, 220, "fan")}${pane(464, 106, 26, 30, 430, "person")}
  ${pane(428, 160, 26, 30, 120, "tv")}${pane(464, 160, 26, 30, 330, "drape")}
  <path d="M378 148h124" stroke="#31497f" stroke-width="3"/>
  <path d="M396 174h152v36H396z" fill="#2a3f70"/><path d="M396 174h152" stroke="#3c5591" stroke-width="3"/>
  <g class="gate"><path d="M356 170h40v40h-40z" fill="#0b2a66" stroke="#0047ab" stroke-width="2.5"/><path d="M376 170v40M356 190h40" stroke="#0047ab" stroke-width="1.5"/></g>
  ${gen(466, 188)}
  <path d="M0 210h1240v40H0z" fill="#0b1224"/><path d="M0 210h1240" stroke="#26365c" stroke-width="2.5"/>
  <path d="M6 231h1234" stroke="#33466f" stroke-width="2" stroke-dasharray="22 26"/>
  <g class="truck-spot"><g transform="translate(0 178) scale(.78)">${tanker()}</g></g>
</svg>`;

function tripState(status) {
  const passed = { ACCEPTED: 1, IN_PROGRESS: 3, DELIVERED: 4 }[status] ?? 0;
  return html`data-on="${status === "DELIVERED"}" data-open="${status === "PAID" || passed > 0}" data-passed="${passed}" style="--spot:${SPOT[status] ?? 30}px"`;
}

export function setTrip(svg, status) {
  const passed = { ACCEPTED: 1, IN_PROGRESS: 3, DELIVERED: 4 }[status] ?? 0;
  svg.dataset.on = status === "DELIVERED";
  svg.dataset.open = status === "PAID" || passed > 0;
  svg.dataset.passed = passed;
  svg.style.setProperty("--spot", `${SPOT[status] ?? 30}px`);
  svg.querySelector(".tanker").dataset.moving = status === "IN_PROGRESS";
}

const PER_FLOOR = 6;
const FLOORS = 4;
export const WINDOWS = PER_FLOOR * FLOORS;

/** A block of flats as a meter: one lit window for each hour of light, or day of cooking */
export const flats = () => html`<svg viewBox="0 0 280 214" class="scene" aria-hidden="true">
  ${waterTank(196, -2)}${dish(70, 40)}
  <path d="M22 40h236v9H22z" fill="#2b4274"/><path d="M30 49h220v157H30z" fill="#1b2f5c"/>
  ${Array.from({ length: WINDOWS }, (_, n) => html`<g class="room">${pane(42 + (n % PER_FLOOR) * 34, 170 - Math.floor(n / PER_FLOOR) * 38, 24, 25, (n % PER_FLOOR) * 45, KINDS[(n * 5 + 3) % 8])}</g>`)}
  ${[1, 2, 3].map((floor) => html`<path d="M30 ${200 - floor * 38}h220" stroke="#2b4274" stroke-width="3"/>`)}
  <path d="M0 206h280" stroke="#33466f" stroke-width="3"/>
</svg>`;

export function setFlats(svg, lit) {
  svg.querySelectorAll(".room").forEach((room, n) => {
    room.dataset.on = n < lit;
  });
}

/** The delivery truck, small enough for a list. White and orange, since yellow only ever means light. */
export const miniTruck = (place = "") => html`<svg viewBox="0 0 40 22" class="mini-truck" aria-hidden="true" ${place}>
  <path d="M1 3h24v13H1z" fill="#f4f4f6"/><path d="M26 5h7l6 6v5H26z" fill="#ff6a00"/><path d="M30 7.5h2.5l3 3.5H30z" fill="#0d1e3f"/>
  <g fill="#0b1224" stroke="#f4f4f6" stroke-width="1.6"><circle cx="8" cy="18" r="3"/><circle cx="17" cy="18" r="3"/><circle cx="32" cy="18" r="3"/></g>
</svg>`;

/** What an order's house looks like while it waits, while fuel is on the way, and after */
export const LIGHT = { PENDING: "dark", PAID: "dark", ACCEPTED: "coming", IN_PROGRESS: "coming", DELIVERED: "lit", CANCELLED: "dark", UNDELIVERED: "dark" };

/** One small building for one order. An order always gets the same one, so the admin's street keeps
 *  its shape. */
export function house(id, status) {
  const building = [
    () => html`<path d="M3 50L32 30l29 20z" fill="#5a3327"/><path d="M8 50h48v32H8z" fill="#24396b"/>
      ${pane(13, 56, 12, 13)}${pane(39, 56, 12, 13, 160)}<path d="M27 60h9v22h-9z" fill="#0b1731"/>`,
    () => html`<path d="M5 22L32 6l27 16z" fill="#6a3a2a"/><path d="M10 22h44v60H10z" fill="#1f3466"/>
      ${pane(15, 28, 14, 15)}${pane(35, 28, 14, 15, 200)}<path d="M10 50h44" stroke="#3c5591" stroke-width="2"/>
      ${pane(15, 57, 14, 15, 320)}<path d="M36 58h11v24H36z" fill="#0b1731"/>`,
    () => html`<path d="M44 8h11v9H44z" fill="#050b18" stroke="#3c5591"/><path d="M6 17h52v4H6z" fill="#3c5591"/><path d="M9 21h46v61H9z" fill="#1b2f5c"/>
      ${[0, 1, 2].map((floor) => [0, 1, 2].map((n) => pane(14 + n * 13, 26 + floor * 19, 10, 12, floor * 120 + n * 90)))}`,
  ][id % 3];
  const state = LIGHT[status];
  return html`<svg viewBox="0 0 64 82" preserveAspectRatio="xMidYMax meet" class="scene house" data-on="${state === "lit"}" aria-hidden="true">
    ${building()}${state === "coming" && miniTruck(html`x="6" y="54" width="51" height="28"`)}
  </svg>`;
}

/** The switch in every house here: from NEPA to your own light. This one goes to Kaigo. */
export const changeover = () => html`<svg viewBox="0 0 208 104" aria-hidden="true">
  <path d="M5 2h198a3 3 0 013 3v94a3 3 0 01-3 3H5a3 3 0 01-3-3V5a3 3 0 013-3z" fill="#1a2c55" stroke="#3c5591" stroke-width="2"/>
  <path d="M10 10l6 6M192 10l6 6M10 88l6 6M192 88l6 6" stroke="#3c5591" stroke-width="2.5"/>
  <path class="nepa-lamp" d="M32 26h20v9H32z"/><path class="kaigo-lamp" d="M156 26h20v9h-20z"/>
  <text x="42" y="64" class="nepa-name">NEPA</text><text x="166" y="64" class="kaigo-name">KAIGO</text>
  <circle cx="104" cy="70" r="22" fill="#0d1e3f" stroke="#3c5591" stroke-width="2"/>
  <g class="lever"><path d="M99 76V30h10v46z" fill="#c9cfdd"/><path d="M93 12h22v22H93z" fill="#ff6a00"/><path d="M93 12h22v6H93z" fill="#ff9a52"/></g>
  <circle cx="104" cy="70" r="6" fill="#3c5591"/>
</svg>`;

/** Somebody pulling the rope until the gen agrees */
export const pulling = () => html`<svg viewBox="0 0 520 250" class="scene pulling" aria-hidden="true">
  <path d="M-420 212v-60h70v-26h60v40h90v-54h70v34h80v-20h50v34h50v-22h40v12h40v-34h40v26h60v-20h40v30h50v-44h34v20h60v-30h50v40h56v-28h70v44h90v-60h60v34h80v-16h120v98z" fill="#0a1530"/>
  ${pool(262, 206, 230, 44)}
  <path d="M316 60h150v150H316z" fill="#1b2f5c"/><path d="M304 60l78-38 96 38z" fill="#4a2b22"/>
  ${pane(334, 78, 30, 36, 60, "drape")}${pane(376, 78, 30, 36, 240, "fan")}${pane(418, 78, 30, 36, 420, "person")}
  ${pane(334, 142, 30, 36, 320, "tv")}<path d="M378 140h36v70h-36z" fill="#0b1731"/>${pane(424, 142, 30, 36, 140)}
  <path d="M-420 210h1360v40H-420z" fill="#0b1224"/><path d="M-420 210h1360" stroke="#26365c" stroke-width="2.5"/>
  <g class="big-gen">
    <path d="M170 196h118M178 196v14M280 196v14" stroke="#050b18" stroke-width="7"/>
    <path d="M172 130h114v62H172z" fill="#ff6a00"/><path d="M182 118h94v12h-94z" fill="#b84c00"/>
    <path d="M216 142h44v32h-44z" fill="#0d1e3f"/><path d="M222 148h14v8h-14zM222 162h32v6h-32z" fill="#3c5591"/><path class="lamp" d="M240 148h14v8h-14z"/>
    <circle cx="192" cy="158" r="14" fill="#0d1e3f"/><path d="M286 140h16v-16" stroke="#050b18" stroke-width="7" fill="none"/>
  </g>
  <g class="rope"><path d="M192 158L120 150" stroke="#f4f4f6" stroke-width="2.5"/><path d="M114 141h7v18h-7z" fill="#f4f4f6"/></g>
  <g class="arm">
    <path d="M84 210l4-44h20l6 44h-11l-6-30-3 30z" fill="#22355f"/>
    <path d="M86 170l-4-34c0-9 6-13 15-13s15 4 15 13l-3 34z" fill="#f4f4f6"/>
    <path d="M92 126v-7h10v7z" fill="#6f4226"/><path d="M87 108c0-8 4-13 10-13s11 5 11 12-4 14-11 14-10-6-10-13z" fill="#8a5a3a"/>
    <path d="M86 105c0-8 4-12 11-12s11 4 11 10l9 1v3H86z" fill="#ff6a00"/>
    <path d="M94 129l8-2 20 19-5 8z" fill="#8a5a3a"/>
  </g>
</svg>`;

/* ---------- The fuels ---------- */

/** Drawn on the same 228 by 292 sheet, so the shapes can stand side by side */
const CAN = "M34 62 C36 54 44 50 52 50 L78 50 C104 48 118 22 150 22 C178 22 186 44 192 62 L206 104 L206 262 C206 274 198 282 186 282 L42 282 C30 282 22 274 22 262 L22 104 Z M118 82 C108 88 108 100 120 104 C140 108 166 106 170 92 C172 70 162 54 150 54 C138 54 130 74 118 82 Z";
const CYLINDER = "M26 128 C26 92 62 78 114 78 C166 78 202 92 202 128 V236 C202 262 170 272 114 272 C58 272 26 262 26 236 Z";
const COLLAR = "M68 88 V40 C68 30 76 24 86 24 H142 C152 24 160 30 160 40 V88 Z M84 44 V66 H144 V44 C144 41 142 40 139 40 H89 C86 40 84 41 84 44 Z";
const FOOT = "M52 262 H176 V280 C176 284 173 286 169 286 H59 C55 286 52 284 52 280 Z";
const cylinderTop = html`<path d="M102 46h24v34h-24z" fill="#39ff14"/><path d="${COLLAR}" fill-rule="evenodd" fill="#0d1e3f" stroke="#6f8cc4" stroke-width="2"/><path d="${FOOT}" fill="#0d1e3f" stroke="#6f8cc4" stroke-width="2"/>`;

const SHAPE = {
  PETROL_PMS: { body: CAN, fill: "#ff6a00", label: 140 },
  DIESEL_AGO: { body: CAN, fill: "#39ff14", label: 140 },
  GAS_LPG: { body: CYLINDER, fill: "#2f78ea", label: 130 },
};

/** A jerrycan or a gas cylinder that fills. `level` runs from 0 to 1. */
export function gauge(fuel, level) {
  const { body, fill, label } = SHAPE[fuel];
  const surface = 282 - 264 * Math.min(1, Math.max(0, level));
  return html`<svg viewBox="0 0 228 292" class="gauge" aria-hidden="true">
    <clipPath id="tank-${fuel}"><path d="${body}" clip-rule="evenodd"/></clipPath>
    ${fuel === "GAS_LPG" && cylinderTop}
    <path d="${body}" fill-rule="evenodd" fill="${fill}" opacity=".22"/>
    <g clip-path="url(#tank-${fuel})"><g class="level" style="transform:translateY(${surface}px)">
      <path class="slosh" fill="${fill}" d="M-10 0Q5-7 20 0T50 0T80 0T110 0T140 0T170 0T200 0T230 0T260 0T290 0V300H-10z"/>
    </g></g>
    ${fuel !== "GAS_LPG" && html`<path d="M40 26h42v22H40z" fill="#0d1e3f"/>`}
    <path d="M54 ${label}h120v104H54z" fill="#0d1e3f"/><path transform="translate(88 ${label + 18}) scale(.142)" fill="#f4f4f6" d="${MARK}"/>
  </svg>`;
}

let cylinders = 0;
/** The brand kit has no gas cylinder, so this one is drawn to stand beside its photographed cans. */
function cylinder() {
  const id = `c${(cylinders += 1)}`;
  const stops = [[0, "#002a6e"], [0.16, "#0a4db4"], [0.34, "#3b86f2"], [0.5, "#1763cf"], [0.8, "#0047ab"], [1, "#00235c"]];
  return html`<svg viewBox="14 14 200 280" aria-hidden="true">
    <linearGradient id="${id}s">${stops.map(([at, colour]) => html`<stop offset="${at}" stop-color="${colour}"/>`)}</linearGradient>
    <linearGradient id="${id}d" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset=".22" stop-color="#fff" stop-opacity="0"/><stop offset=".86" stop-opacity="0"/><stop offset="1" stop-opacity=".45"/></linearGradient>
    ${cylinderTop}
    <path d="${CYLINDER}" fill="url(#${id}s)"/><path d="${CYLINDER}" fill="url(#${id}d)"/>
    <path d="M26 122H202M26 246H202" stroke="#000" stroke-opacity=".18" stroke-width="2"/>
    <path d="M46 132h136v104H46z" fill="#1c2c4d"/><path transform="translate(60 148) scale(.09)" fill="#2169cc" d="${MARK}"/>
    <text x="102" y="190" font-size="16" fill="#f4f4f6" class="brand-text" textLength="68" lengthAdjust="spacingAndGlyphs">Kaigo</text>
    <text x="103" y="204" font-size="8" font-weight="600" fill="#f4f4f6" textLength="66">ENERGY</text>
  </svg>`;
}

/** What the customer gets, as it looks when it reaches the gate */
export const fuelPicture = (fuel, { picture }) => html`<span class="can">${picture ? html`<img src="${picture}" alt="" width="560" height="784">` : cylinder()}</span>`;

/* ---------- Small things ---------- */

const ICONS = {
  arrow: "M4 12h15M13 6l6 6-6 6",
  back: "M20 12H5M11 18l-6-6 6-6",
  check: "M4 12.5l5 5L20 6.5",
  cross: "M5 5l14 14M19 5L5 19",
  clock: "M12 6.5V12l4 2.5M21 12a9 9 0 11-18 0 9 9 0 0118 0z",
  pin: "M12 21.5S19 15 19 9.5a7 7 0 10-14 0c0 5.5 7 12 7 12zM9.5 9.5h5",
  phone: "M6.5 3.5h3l1.5 4-2 1.5a11 11 0 006 6l1.5-2 4 1.5v3a2 2 0 01-2.2 2A17 17 0 014.5 5.7a2 2 0 012-2.2z",
  signal: "M9 19h6M7.5 15.5a6 6 0 019 0M4 11.5a11 11 0 0116 0",
  bolt: "M13 3L5 13.5h6L10 21l8-10.5h-6L13 3z",
  again: "M4 12a8 8 0 0114-5.3L20 9M20 4v5h-5M20 12a8 8 0 01-14 5.3L4 15M4 20v-5h5",
  list: "M4 6h16M4 12h16M4 18h10",
  person: "M12 11.5a4 4 0 100-8 4 4 0 000 8zM4 20.5c.6-4 3.8-6 8-6s7.4 2 8 6",
  people: "M9 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM2.5 19.5c.5-3.5 3-5.3 6.5-5.3s6 1.8 6.5 5.3M16 10.9a3.3 3.3 0 000-6.5M18.5 14.7c1.8.8 2.8 2.4 3 4.8",
  street: "M3.5 20.5v-9L9 7l5.5 4.5v9M14.5 20.5V8l6-1v13.5M2 20.5h20M7.5 20.5v-5h3v5",
  tank: "M5 6.5C5 4.8 8 4 12 4s7 .8 7 2.5S16 9 12 9 5 8.2 5 6.5zM5 6.5v11C5 19.2 8 20 12 20s7-.8 7-2.5v-11M5 12c0 1.7 3 2.5 7 2.5s7-.8 7-2.5",
  truck: "M2.5 6.5h11v10h-11zM13.5 10h4l3.5 3.5v3h-7.5M7 19a2 2 0 100-4 2 2 0 000 4zM17.5 19a2 2 0 100-4 2 2 0 000 4z",
  out: "M14 4.5h5.5v15H14M10 8l-4 4 4 4M6 12h9",
};
export const icon = (name, size = 20) => html`<svg class="icon" viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true"><path d="${ICONS[name]}"/></svg>`;

export const logo = html`<span class="logo"><svg viewBox="0 0 385 482" aria-hidden="true"><path d="${MARK}"/></svg><span><b>Kaigo</b><i>ENERGY</i></span></span>`;
