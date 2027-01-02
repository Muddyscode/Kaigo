import { api, config, session } from "./api.js";
import { changeover, fuelPicture, icon, logo, setTrip, street, trip } from "./drawings.js";
import { FUELS, aUnit, amount, light, naira, units } from "./fuels.js";
import { html, render } from "./html.js";
import { setFigures } from "./meter.js";

const $ = (id) => document.getElementById(id);
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

const DRAW = {
  logo: () => logo,
  arrow: () => icon("arrow"),
  street,
  changeover,
  trip: () => trip("PAID"),
  cylinder: () => fuelPicture("GAS_LPG", FUELS.GAS_LPG),
  pane: () => html`<svg viewBox="0 0 22 26" aria-hidden="true"><path d="M1 1h20v24H1z"/><path d="M11 1v24M1 13h20"/></svg>`,
};
for (const place of document.querySelectorAll("[data-draw]")) render(place, DRAW[place.dataset.draw]());

/* The light. Whoever doesn't find the switch still sees it come back. */
const hero = $("hero");
function setLight(on) {
  clearTimeout(waiting);
  hero.dataset.on = on;
  $("changeover").setAttribute("aria-checked", on);
}
const waiting = setTimeout(() => setLight(true), still ? 0 : 3200);
$("changeover").addEventListener("click", () => setLight(hero.dataset.on !== "true"));

/* The pump. These prices are only what it shows while the API answers, and the order page always
   asks the API. They match the defaults in backend/app/core/config.py. */
let prices = { PETROL_PMS: { unit: "L", unit_price_kobo: 86700 }, DIESEL_AGO: { unit: "L", unit_price_kobo: 111500 }, GAS_LPG: { unit: "kg", unit_price_kobo: 150000 } };
const pump = $("pump");

function showPump() {
  const { fuel, quantity } = Object.fromEntries(new FormData(pump));
  const { unit, unit_price_kobo } = prices[fuel];
  const { gen, words } = light(fuel, Number(quantity), "");
  setFigures($("sale"), naira(Math.round(quantity * unit_price_kobo)));
  setFigures($("volume"), String(Number(quantity)));
  $("volume-label").textContent = units(unit);
  $("lasts").textContent = `About ${words}`;
  $("gen").textContent = `${gen.name}, ${gen.size}`;
  for (const [name, item] of Object.entries(prices)) $(`price-${name}`).textContent = `${naira(item.unit_price_kobo)} ${aUnit(item.unit)}`;
}
pump.addEventListener("change", ({ target }) => {
  if (target.name === "fuel") {
    const { presets, usually } = FUELS[target.value];
    render($("quantities"), html`${presets.map((preset) => html`<label><input type="radio" name="quantity" value="${preset}" ${preset === usually && html`checked`}>${amount(preset, prices[target.value].unit)}</label>`)}`);
  }
  showPump();
  setLight(true);
});
pump.reset(); // a browser may bring back an old choice when somebody presses Back
showPump();

/* Following it home */
const steps = [...$("steps").children];
const road = document.querySelector(".road .trip");
let step = 0;
let held = still;
let turning;
function showStep(n) {
  step = n;
  setTrip(road, steps[n].dataset.status);
  steps.forEach((item, at) => {
    item.dataset.lit = at <= n;
    item.firstElementChild.setAttribute("aria-pressed", at === n);
  });
}
steps.forEach((item, n) =>
  item.firstElementChild.addEventListener("click", () => {
    held = true;
    clearInterval(turning);
    showStep(n);
  }),
);
showStep(0);

/* Nothing moves where nobody is looking */
new IntersectionObserver(([seen]) => hero.classList.toggle("resting", !seen.isIntersecting)).observe(hero);
new IntersectionObserver(
  ([seen]) => {
    $("follow").classList.toggle("resting", !seen.isIntersecting);
    clearInterval(turning);
    if (seen.isIntersecting && !held) turning = setInterval(() => showStep((step + 1) % steps.length), 3600);
  },
  { threshold: 0.3 },
).observe($("follow"));

$("gate").addEventListener("click", ({ currentTarget: gate }) => {
  const open = gate.getAttribute("aria-expanded") !== "true";
  gate.setAttribute("aria-expanded", open);
  gate.setAttribute("aria-label", open ? "Close the gate" : "Open the gate");
});

/* Everything above works before the API has answered */
if (session.token()) {
  $("account").href = "/app";
  $("account").textContent = "My account";
  $("try").hidden = true;
}
try {
  if (!(await config()).demo_mode) $("try").hidden = true;
  prices = Object.fromEntries((await api("/catalog")).map((item) => [item.fuel_type, item]));
  showPump();
} catch (error) {
  console.warn(error.message);
}
