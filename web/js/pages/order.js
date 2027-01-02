/* Placing an order. Open to everyone: a new customer says what they need first and who they are last. */

import { DRAFT, api, config } from "../api.js";
import { auth, homeFor, loginAs, register } from "../auth.js";
import { WINDOWS, flats, fuelPicture, icon, setFlats } from "../drawings.js";
import { FUELS, aUnit, amount, light, naira, units, when } from "../fuels.js";
import { busy, html, onPress, render } from "../html.js";
import { setFigures } from "../meter.js";
import { arrow, onSend } from "../parts.js";
import { registerFields } from "./door.js";

const EXAMPLE = "12 Admiralty Way, Lekki Phase 1, opposite the bank, the blue gate";
/** How people here describe a house. Each starts a phrase for the customer to finish. */
const LANDMARKS = ["Opposite", "Beside", "After the", "The gate is"];

/** What a datetime-local input expects: this device's own time, without a zone */
const localInput = (date) => new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);

/** The link somebody pressed wins over what was saved. The time is never kept: it would be old. */
function begin(query) {
  const saved = JSON.parse(localStorage.getItem(DRAFT) ?? "{}");
  const asked = query.get("fuel");
  const fuel = Object.hasOwn(FUELS, asked) ? asked : (saved.fuel ?? "PETROL_PMS");
  const quantity = query.get("quantity") ?? (fuel === saved.fuel && saved.quantity) ?? "";
  return { fuel, quantity: quantity || String(FUELS[fuel].usually), runs: saved.runs ?? "", address: saved.address ?? "", time: "" };
}

const meter = (place) => html`<div class="so-far ${place}"><p><b class="display" data-words></b><small data-more></small></p>${flats()}</div>`;

export default async function order(root, { query, signal, go }) {
  if (auth.user && auth.user.role !== "USER") return go(homeFor(auth.user.role), { replace: true });
  const [catalog, offer, mine] = await Promise.all([api("/catalog"), config(), auth.user ? api("/orders?limit=1") : []]);
  const draft = begin(query);
  const item = () => catalog.find(({ fuel_type }) => fuel_type === draft.fuel);
  // In the demo everyone shares one customer, so the last address is a stranger's
  const suggestion = offer.demo_mode ? EXAMPLE : mine[0]?.delivery_address;
  let asking = "what";

  render(root, html`<div class="wrap ordering">
    <form class="fill" id="order">
      <section>
        <h1 id="what">What has finished?</h1>
        <fieldset class="fuels tall" aria-labelledby="what">${catalog.map(({ fuel_type, label, unit, unit_price_kobo }) => html`<label><input type="radio" name="fuel" value="${fuel_type}" ${fuel_type === draft.fuel && html`checked`}>${fuelPicture(fuel_type, FUELS[fuel_type])}<b>${label}</b><small>${naira(unit_price_kobo)} ${aUnit(unit)}</small></label>`)}</fieldset>
      </section>
      <section id="runs"></section>
      <section>
        <h2>How much?</h2>
        ${meter("narrow-only")}
        <div class="how-much">
          <label class="field"><span id="unit"></span><input name="quantity" type="number" inputmode="decimal" min="1" max="50000" step="0.01" required value="${draft.quantity}"></label>
          <div class="keys" id="presets"></div>
        </div>
      </section>
      <section>
        <label class="field where"><span class="display">Where to</span>
          <textarea name="address" required minlength="10" maxlength="500" rows="3" autocomplete="street-address" placeholder="Street and area, then how you'd describe it to a friend">${draft.address}</textarea></label>
        <div class="starts">
          ${suggestion && html`<button type="button" id="suggest" data-do="suggest">${icon("pin", 18)}<span>${offer.demo_mode ? "Use an example address" : suggestion}</span></button>`}
          ${LANDMARKS.map((phrase) => html`<button type="button" data-do="landmark">${phrase}</button>`)}
        </div>
      </section>
      <section role="group" aria-labelledby="when">
        <h2 id="when">When</h2>
        <div class="keys two" id="times"><button type="button" data-do="now">${icon("bolt", 18)} Now</button><button type="button" data-do="later">${icon("clock", 18)} Pick a time</button></div>
        <label class="field" id="time" hidden>Day and time<input name="time" type="datetime-local" min="${localInput(new Date())}"></label>
      </section>
    </form>

    <div class="fill" id="who" hidden>
      <h1>Who is it for?</h1>
      ${offer.demo_mode && html`<p class="only-looking"><b>Only looking around?</b><button type="button" class="button go short" data-do="demo">Use the demo customer</button></p>`}
      <form id="person">${registerFields}</form>
      <p class="links"><button type="button" class="link" data-do="back">Change the order</button><span>Ordered before? <a class="link" href="/login?order">Sign in</a></span></p>
    </div>

    <!-- On a phone this is the bar that stays under the thumb, above the links -->
    <aside class="tally on-dark">
      ${meter("wide-only")}
      <div class="total">
        <p aria-live="polite"><span class="figures" id="total"></span><small id="summary"></small></p>
        <button class="button go" id="next" form="order">${auth.user ? "Place order" : "Next"}</button>
      </div>
      <p class="short-of" id="short" hidden></p>
      <p class="hold wide-only">You pay after this, and we hold the fuel for ${offer.order_expiry_minutes} minutes</p>
      <div id="problem"></div>
    </aside>
  </div>`);

  const $ = (id) => root.querySelector(`#${id}`);
  const form = $("order");
  const problem = $("problem");

  function showFuel() {
    const { question, runs, presets } = FUELS[draft.fuel];
    const { gen } = light(draft.fuel, 0, draft.runs);
    const { unit } = item();
    render($("runs"), html`<h2>${question}</h2><div class="gens">${runs.map(({ id, name, size }) => html`<button type="button" data-do="gen" data-id="${id}" aria-pressed="${id === gen.id}"><b>${name}</b><small>${size}</small></button>`)}</div>`);
    render($("presets"), presets.map((preset) => html`<button type="button" data-do="preset" data-quantity="${preset}" aria-pressed="${Number(draft.quantity) === preset}">${amount(preset, unit)}</button>`));
    $("unit").textContent = units(unit);
  }

  function showTotal() {
    const quantity = Number(draft.quantity) || 0;
    const { unit, unit_price_kobo, quantity_available, label } = item();
    const { count, each, words } = light(draft.fuel, quantity, draft.runs);
    const days = Math.floor(count / 24);
    const more = each === "day" ? "More than three weeks" : days === 1 ? "A whole day and night" : `${days.toLocaleString("en-NG")} days and nights`;
    root.querySelectorAll(".so-far").forEach((place) => {
      place.querySelector("[data-words]").textContent = `About ${words}`;
      place.querySelector("[data-more]").textContent = count >= WINDOWS ? more : `Every window is one ${each}`;
      setFlats(place.querySelector("svg"), count);
    });
    setFigures($("total"), naira(Math.round(quantity * unit_price_kobo)));
    $("summary").textContent = `${amount(quantity, unit)} of ${label.toLowerCase()}, ${draft.time ? when(draft.time) : "now"}`;
    $("short").hidden = quantity <= quantity_available;
    $("short").textContent = `Only ${amount(quantity_available, unit)} left right now`;
    $("next").disabled = quantity > quantity_available;
    const [now, later] = $("times").children;
    now.setAttribute("aria-pressed", !draft.time);
    later.setAttribute("aria-pressed", Boolean(draft.time));
    $("time").hidden = !draft.time;
    $("suggest")?.toggleAttribute("hidden", draft.address === suggestion);
  }

  function change(part) {
    Object.assign(draft, part);
    localStorage.setItem(DRAFT, JSON.stringify(draft));
    showFuel();
    showTotal();
  }

  form.addEventListener("input", ({ target }) => {
    if (target.name === "fuel") {
      const quantity = String(FUELS[target.value].usually);
      form.elements.quantity.value = quantity;
      change({ fuel: target.value, quantity });
    } else change({ [target.name]: target.value });
  });

  function ask(which) {
    asking = which;
    form.hidden = which === "who";
    $("who").hidden = which === "what";
    $("next").setAttribute("form", which === "who" ? "person" : "order");
    $("next").textContent = auth.user || which === "who" ? "Place order" : "Next";
    render(problem, "");
    scrollTo(0, 0);
  }

  async function place() {
    const { id } = await api("/orders", "POST", {
      fuel_type: draft.fuel,
      quantity: Number(draft.quantity),
      delivery_address: draft.address.trim(),
      scheduled_time: draft.time ? new Date(draft.time).toISOString() : null,
    });
    localStorage.removeItem(DRAFT);
    await go(`/app/orders/${id}`);
  }

  onSend(form, () => (auth.user ? busy($("next"), problem, place) : ask("who")), signal);
  onSend(
    $("person"),
    (details) =>
      busy($("next"), problem, async () => {
        // Somebody whose order failed after they registered is signed in by now
        if (auth.user || (await register(details))) return place();
        render(root, html`<div class="wrap sorry"><h1>Check your email</h1><p>We sent a link to ${details.email}, and your order is saved on this device until you sign in</p></div>`);
      }),
    signal,
  );
  onPress(
    root,
    {
      gen: ({ dataset }) => change({ runs: dataset.id }),
      preset({ dataset }) {
        form.elements.quantity.value = dataset.quantity;
        change({ quantity: dataset.quantity });
      },
      suggest() {
        form.elements.address.value = suggestion;
        change({ address: suggestion });
      },
      landmark(button) {
        const field = form.elements.address;
        const soFar = field.value.trimEnd().replace(/[.,]$/, "");
        const phrase = button.textContent;
        field.value = soFar ? `${soFar}, ${phrase.toLowerCase()} ` : `${phrase} `;
        change({ address: field.value });
        field.focus();
      },
      now: () => change({ time: "" }),
      later() {
        const time = draft.time || localInput(new Date(Date.now() + 2 * 3_600_000));
        form.elements.time.value = time;
        change({ time });
      },
      back: () => ask("what"),
      demo: (button) =>
        busy(button, problem, async () => {
          await loginAs("customer");
          await place();
        }),
    },
    signal,
  );
  showFuel();
  root.addEventListener("shown", showTotal, { once: true }); // so the figures roll where they can be seen
}
