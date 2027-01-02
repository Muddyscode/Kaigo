/* One job, as the driver sees it at the gate */

import { api, config } from "../api.js";
import { fuelPicture, icon } from "../drawings.js";
import { FUELS, amount, deliverBy } from "../fuels.js";
import { busy, html, onPress, render } from "../html.js";
import { followOrder } from "../live.js";
import { tag } from "../parts.js";

const EVERY_MS = 5_000;
const REASONS = ["Nobody was there", "The address was not found", "It was not safe to deliver", "My vehicle broke down"];

/** A loop around Lekki, for showing the live map from a desk */
const madeUp = (step) => ({ latitude: 6.4401 + Math.sin(step / 12) * 0.008, longitude: 3.4551 + Math.cos(step / 12) * 0.012 });

const whatWentWrong = html`
  <h2>What went wrong?</h2>
  <p>Bring the fuel back, and another driver gets one try before the customer is refunded</p>
  <div class="reasons">${REASONS.map((reason) => html`<button type="button" class="button plain" data-do="fail">${reason}</button>`)}</div>
  <button type="button" class="link" data-do="close">Go back</button>`;

/** Sends the driver's position every few seconds, and tells `said` how that is going. Returns a
 *  function that stops it. */
function shareLocation(id, pretend, said) {
  const fine = "The customer can see where you are";
  let position;
  let step = 0;
  let watch;
  if (!pretend) {
    if (!navigator.geolocation) return said("This device can't share its location", false);
    watch = navigator.geolocation.watchPosition(
      ({ coords }) => {
        position = { latitude: coords.latitude, longitude: coords.longitude };
        said(fine, true);
      },
      ({ code }) => said(code === 1 ? "Allow location for this site so the customer can follow you" : "Can't find your location right now", false),
      { enableHighAccuracy: true, maximumAge: EVERY_MS },
    );
  }
  said(fine, true);
  const send = () => {
    const point = pretend ? madeUp(step++) : position;
    if (point) api(`/drivers/orders/${id}/location`, "POST", point).catch(() => said("Your last position didn't go through, trying again", false));
  };
  send();
  const timer = setInterval(send, EVERY_MS);
  return () => {
    clearInterval(timer);
    if (watch !== undefined) navigator.geolocation.clearWatch(watch);
  };
}

export default async function jobScreen(root, { id, signal, go }) {
  const { demo_mode: demo } = await config();
  let job = await api(`/orders/${id}`);
  let stop;
  let pretend = false;
  let failing = false; // kept here, because every position sent draws this screen again

  render(root, html`<div class="wrap job">
    <header class="heading"><h1>Job #${id}</h1><span id="tag"></span></header>
    <section id="load"></section>
    <section class="sharing" id="sharing" hidden><p id="signal"></p>${demo && html`<label><input type="checkbox" id="pretend">Send a made-up route instead of my location</label>`}</section>
    <section id="steps"></section><div id="problem"></div></div>`);
  const $ = (name) => root.querySelector(`#${name}`);

  function share() {
    stop?.();
    stop = undefined;
    const going = job.status === "IN_PROGRESS" && !signal.aborted;
    $("sharing").hidden = !going;
    if (going) stop = shareLocation(id, pretend, (words, well) => render($("signal"), html`<span class="${well ? "well" : "badly"}">${icon("signal", 22)}</span>${words}`));
  }

  function show() {
    const { status, customer_name, customer_phone, delivery_address } = job;
    render($("tag"), tag(status));
    render($("load"), html`<div class="carry">${fuelPicture(job.fuel_type, FUELS[job.fuel_type])}<p><b class="display">${amount(job.quantity, job.unit)}</b>${FUELS[job.fuel_type].name}<small>${deliverBy(job)}</small></p></div>
      <p class="address">${delivery_address}</p>
      <div class="buttons"><a class="button plain short" target="_blank" rel="noreferrer" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(delivery_address)}">${icon("pin", 18)}Open in Maps</a>
      ${customer_phone ? html`<a class="button plain short" href="tel:${customer_phone.replace(/[^+\d]/g, "")}">${icon("phone", 18)}Call ${customer_name}</a>` : html`<span class="small quiet">${customer_name} left no phone number</span>`}</div>`);
    failing &&= status === "IN_PROGRESS";
    render($("steps"), failing ? whatWentWrong : {
      ACCEPTED: html`<button type="button" class="button wide" data-do="start">Start delivery</button><button type="button" class="button plain wide" data-do="reject">Can't take it</button>`,
      IN_PROGRESS: html`<button type="button" class="button go wide" data-do="deliver">${icon("check")}Delivered</button><button type="button" class="button plain wide" data-do="open">I can't deliver this</button>`,
    }[status]);
  }

  async function refresh() {
    const before = job.status;
    job = await api(`/orders/${id}`);
    if (signal.aborted) return;
    show();
    if (job.status !== before) share();
  }

  const move = (button, step, body) => busy(button, $("problem"), () => api(`/drivers/orders/${id}/${step}`, "POST", body));
  onPress(
    root,
    {
      start: async (button) => (await move(button, "start"), refresh()),
      deliver: async (button) => (await move(button, "deliver"), refresh()),
      reject: async (button) => (await move(button, "reject")) && go("/driver"),
      // Two presses, because this takes the job away from the driver
      open: () => show((failing = true)),
      close: () => show((failing = false)),
      fail: async (button) => (await move(button, "fail", { reason: button.textContent })) && go("/driver"),
    },
    signal,
  );
  $("pretend")?.addEventListener("change", ({ target }) => {
    pretend = target.checked;
    share();
  });

  show();
  share();
  followOrder(id, { changed: () => refresh().catch(() => {}), line() {} }, signal);
  signal.addEventListener("abort", () => stop?.());
}
