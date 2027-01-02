/* Pieces that more than one screen shows. */

import { api, keepFresh } from "./api.js";
import { house, icon } from "./drawings.js";
import { STATUS, ofFuel } from "./fuels.js";
import { html, onPress, render } from "./html.js";

export const tag = (status) => html`<span class="tag ${status.toLowerCase()}">${STATUS[status]}</span>`;

/** One order in a list, the same for customers, drivers and admins */
export const orderRow = (order, detail, end = "") => html`
  <span class="tonight">${house(order.id, order.status)}</span>
  <span class="about"><b>${ofFuel(order)} <i>#${order.id}</i></b><small>${detail}</small></span>
  ${tag(order.status)}${end}`;

export const field = (label, attributes, hint) => html`<label class="field">${label}<input ${attributes}>${hint && html`<small>${hint}</small>`}</label>`;

/** A form that sends what was typed. `save` gets the values by name. */
export function onSend(form, save, signal) {
  form.addEventListener(
    "submit",
    (event) => {
      event.preventDefault();
      save(Object.fromEntries(new FormData(form)), event.submitter ?? form.querySelector("button:not([type='button'])"));
    },
    { signal },
  );
}

const PAGE = 20;

/** A list of orders that refreshes itself, and shows older ones on request. Returns `refresh`. */
export async function orderList(root, { path, row, empty }, signal) {
  let pages = 1;
  async function load() {
    const orders = [];
    let more = true;
    for (let page = 0; page < pages && more; page += 1) {
      const last = orders.at(-1);
      const next = await api(`${path}?limit=${PAGE}${last ? `&before_id=${last.id}` : ""}`);
      orders.push(...next);
      more = next.length === PAGE;
    }
    if (signal.aborted) return;
    render(root, orders.length ? html`<ul class="rows">${orders.map((order) => html`<li>${row(order)}</li>`)}</ul>${more && html`<button type="button" class="button plain short older" data-do="older">Show older orders</button>`}` : empty);
  }
  onPress(root, { older: () => load((pages += 1)) }, signal);
  await load();
  keepFresh(() => load().catch(() => {}), 10_000, signal); // a missed refresh is made up by the next
  return load;
}

/** A driver for a paid order, or the order back from its driver */
export function assign(order, drivers) {
  if (order.status === "PAID") {
    return html`<label class="choose"><span class="hide">Driver for order ${order.id}</span>
      <select data-order="${order.id}"><option value="" selected disabled>${drivers.length ? "Choose a driver" : "No drivers working"}</option>${drivers.map(({ id, name }) => html`<option value="${id}">${name}</option>`)}</select></label>`;
  }
  if (order.status === "ACCEPTED" || order.status === "IN_PROGRESS") {
    return html`<span class="with">${order.driver_name}<button type="button" class="button plain short" data-do="takeBack" data-order="${order.id}">Take back</button></span>`;
  }
  return "";
}

export const workingDrivers = async () => (await api("/admin/users")).filter(({ role, is_active }) => role === "DRIVER" && is_active);

/** Makes every `assign` under `root` work, then calls `refresh` */
export function onAssign(root, problem, refresh, busy, signal) {
  root.addEventListener(
    "change",
    ({ target }) => target.dataset.order && busy(target.parentElement, problem, () => api(`/admin/orders/${target.dataset.order}/assign/${target.value}`, "POST").finally(() => {
      target.value = "";
      return refresh();
    })),
    { signal },
  );
  onPress(root, { takeBack: (button) => busy(button, problem, () => api(`/admin/orders/${button.dataset.order}/unassign`, "POST").finally(refresh)) }, signal);
}

export const arrow = html`<span class="icon-go">${icon("arrow")}</span>`;
