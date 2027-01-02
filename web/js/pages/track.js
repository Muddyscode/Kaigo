/* One order, followed from the filling station to the gate. Drawn once, then only what changed is
   touched, so the truck drives on from where it was and the map never jumps. */

import { api, config } from "../api.js";
import { fuelPicture, icon, setTrip, trip } from "../drawings.js";
import { FUELS, deliverBy, naira, ofFuel, when } from "../fuels.js";
import { busy, html, onPress, plain, render, trouble } from "../html.js";
import { followOrder } from "../live.js";
import { drawMap } from "../map.js";

const FINISHED = ["DELIVERED", "UNDELIVERED", "CANCELLED"];
/** Named as things that happened, unlike the tags, which say what is going on now */
const ROAD = [["PENDING", "Order placed"], ["PAID", "Paid"], ["ACCEPTED", "Driver found"], ["IN_PROGRESS", "On the way"], ["DELIVERED", "Delivered"]];

function headline(order) {
  const fuel = ofFuel(order);
  return {
    PENDING: ["Pay to send it out", `${fuel} is waiting at the station`],
    PAID: ["Finding a driver", `${fuel} is yours, and nobody else can buy it`],
    ACCEPTED: [`${order.driver_name} is coming`, "Loading at the station now"],
    IN_PROGRESS: ["On the way", `${order.driver_name} has left the station`],
    DELIVERED: ["Up Kaigo!", order.fuel_type === "GAS_LPG" ? "Put the pot on" : "Everybody's fan is turning"],
    UNDELIVERED: ["We couldn't deliver it", "The fuel went back to the station"],
    CANCELLED: ["Cancelled", plain(order.history.at(-1)?.note ?? "This order was cancelled")],
  }[order.status];
}

function news(order) {
  const problem = order.failed_deliveries.at(-1);
  const due = naira(order.refund_due_kobo);
  return html`
    ${order.refund_due_kobo > 0 && html`<p class="news owed" role="status">${order.status === "UNDELIVERED" ? `We owe you ${due} for this order and will return it` : `${due} reached us too late for this order, so we owe it back to you`}</p>`}
    ${order.refunded_kobo > 0 && html`<p class="news returned" role="status"><b class="display">${naira(order.refunded_kobo)} is back with you</b>${order.failed_deliveries.length > 1 ? "Two drivers tried and could not deliver" : "The driver could not deliver, and nobody else was free to try"}</p>`}
    ${problem && order.status !== "UNDELIVERED" && order.driver_name && order.status !== "DELIVERED" && html`<p class="news second" role="status"><b class="display">${order.driver_name} is bringing it now</b>The first driver could not deliver: ${plain(problem.reason).toLowerCase()}</p>`}`;
}

/** The road ahead, with the time each step happened */
function journey({ status, history, driver_name }) {
  if (status === "CANCELLED") return html`<li data-done="true">${icon("cross", 18)}<b>${plain(history.at(-1)?.note ?? "Cancelled")}</b><small>${when(history.at(-1).created_at)}</small></li>`;
  const road = status === "UNDELIVERED" ? [...ROAD.slice(0, -1), ["UNDELIVERED", "Could not be delivered"]] : ROAD;
  const reached = road.findIndex(([name]) => name === status);
  return road.map(([name, label], step) => {
    // An order can go back a step, so the newest time counts
    const event = history.findLast(({ to_status }) => to_status === name);
    const done = step <= reached;
    return html`<li data-done="${done}" ${step === reached && html`aria-current="step"`}>${done && icon(name === "UNDELIVERED" ? "cross" : "check", 18)}<b>${label}</b>${done && event && html`<small>${when(event.created_at)}</small>`}${name === "ACCEPTED" && done && driver_name && html`<small>${driver_name}</small>`}</li>`;
  });
}

export default async function track(root, { id, query, signal }) {
  const offer = await config();
  let order = await api(`/orders/${id}`);
  let map;
  let live = false;

  render(root, html`
    <section class="band on-dark">
      ${trip(order.status)}
      <div class="now" aria-live="polite" id="now"></div>
    </section>
    <div class="wrap tracking">
      <div class="left">
        <div id="pay"></div><div id="news"></div>
        <div id="map" hidden></div>
        <div id="shirt"></div>
      </div>
      <div class="right">
        <section id="receipt"></section>
        <ol class="journey" id="journey"></ol>
      </div>
    </div>`);
  const $ = (name) => root.querySelector(`#${name}`);

  function show() {
    const { status, last_latitude, last_longitude } = order;
    const moving = status === "ACCEPTED" || status === "IN_PROGRESS";
    const [title, text] = headline(order);
    setTrip(root.querySelector(".trip"), status);
    render($("now"), html`<h1>${title}</h1><p>${text}</p>${status === "DELIVERED" && html`<a class="button go short" href="/order?fuel=${order.fuel_type}&quantity=${order.quantity}">${icon("again", 18)}Order again</a>`}`);
    render($("news"), news(order));
    render($("receipt"), html`${fuelPicture(order.fuel_type, FUELS[order.fuel_type])}
      <div><b class="display">${naira(order.total_kobo)}</b><small>${ofFuel(order)} at ${naira(order.unit_price_kobo)}</small></div>
      <dl><div><dt>Order</dt><dd>#${order.id}</dd></div><div><dt>To</dt><dd>${order.delivery_address}</dd></div><div><dt>When</dt><dd>${deliverBy(order)}</dd></div></dl>`);
    render($("journey"), journey(order));
    render($("shirt"), moving && html`<section class="shirt on-dark"><p><b class="display">Check the shirt before you open</b>${order.driver_name} is wearing this one</p><img src="/img/polo-back.webp" alt="A navy shirt with the Kaigo Energy badge on the back" width="800" height="931"></section>`);

    const located = moving && last_latitude !== null && last_longitude !== null;
    $("map").hidden = !located;
    if (located) {
      map ??= drawMap($("map"), signal);
      map.moveTo(last_latitude, last_longitude);
    }
    showPay();
    root.querySelector(".tracking").classList.toggle("settled", FINISHED.includes(status) && !order.refund_due_kobo && !order.refunded_kobo);
  }

  function showPay() {
    if (order.status !== "PENDING") return render($("pay"), "");
    render($("pay"), html`<section class="pay">
      <h2>${naira(order.total_kobo)}</h2><p id="held"></p>
      <div class="buttons">
        ${offer.card_payments && html`<button type="button" class="button" data-do="card">Pay with card</button>`}
        ${offer.demo_mode && html`<button type="button" class="button ${offer.card_payments && "plain"}" data-do="simulate">Simulate payment</button>`}
        <button type="button" class="button plain" data-do="cancel">Cancel order</button>
      </div><div class="problem"></div></section>`);
    tick();
  }

  function tick() {
    const held = $("held");
    if (!held) return;
    const left = Math.max(0, Math.round((Date.parse(order.created_at) + offer.order_expiry_minutes * 60_000 - Date.now()) / 1000));
    held.textContent = left ? `Your fuel is held for ${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}` : "The time to pay has run out, so this order will be cancelled";
  }

  async function refresh() {
    const next = await api(`/orders/${id}`);
    if (signal.aborted) return;
    order = next;
    show();
  }
  const quietly = () => refresh().catch(() => {}); // the next one makes up for it

  const payment = (button, work) => busy(button, root.querySelector(".problem"), () => work().finally(quietly));
  onPress(
    root,
    {
      simulate: (button) => payment(button, () => api(`/payments/${id}/simulate`, "POST")),
      cancel: (button) => payment(button, () => api(`/orders/${id}/cancel`, "POST")),
      card: (button) => payment(button, async () => location.assign((await api(`/payments/${id}/checkout`, "POST")).payment_url)),
    },
    signal,
  );

  show();
  followOrder(id, { changed: quietly, line: (open) => (live = open) }, signal);
  const clock = setInterval(tick, 1000);
  // Some office networks block the live line. Without it the page asks again every few seconds.
  const fallback = setInterval(() => live || document.hidden || FINISHED.includes(order.status) || quietly(), 5000);
  signal.addEventListener("abort", () => [clock, fallback].forEach(clearInterval));

  // Paystack adds ?reference= when it sends the customer back here
  if (query.has("reference")) {
    history.replaceState(null, "", location.pathname);
    const held = $("held");
    if (held) held.textContent = "Checking your payment";
    api(`/payments/${id}/confirm`, "POST").then(quietly, (error) => render(root.querySelector(".problem") ?? $("news"), trouble(error)));
  }
}
