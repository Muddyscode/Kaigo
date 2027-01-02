/* The admin's evening: one house on the street for every order */

import { api, keepFresh } from "../api.js";
import { gauge, house, miniTruck } from "../drawings.js";
import { FUELS, STATUS, amount, dueAt, naira, when } from "../fuels.js";
import { busy, html, plain, render } from "../html.js";
import { assign, onAssign, orderRow, workingDrivers } from "../parts.js";

/** Only for drawing the cans. The seeded amount, or more if there is more. */
export const FULL_TANK = 10_000;

export default async function board(root, { signal }) {
  render(root, html`<section class="band street-band on-dark" id="street"></section><div class="wrap board"><div id="problem"></div><section id="next"></section><section id="owed"></section><div class="halves" id="figures"></div><section id="log"></section></div>`);
  const $ = (name) => root.querySelector(`#${name}`);

  async function load() {
    const [stats, orders, drivers] = await Promise.all([api("/admin/dashboard"), api("/admin/orders?limit=24"), workingDrivers()]);
    if (signal.aborted) return;
    const { PAID: waiting, ACCEPTED, IN_PROGRESS, UNDELIVERED } = stats.orders_by_status;
    const next = orders.filter(({ status }) => status === "PAID").reverse().slice(0, 4);

    render($("street"), html`<header><h1>${waiting === 0 ? "Everybody has light" : `${waiting} ${waiting === 1 ? "house needs" : "houses need"} a driver`}</h1>
      <p>${ACCEPTED + IN_PROGRESS} on the way, ${stats.active_drivers} ${stats.active_drivers === 1 ? "driver" : "drivers"} working</p></header>
      <ul aria-label="The street tonight">${orders.filter(({ status }) => status !== "CANCELLED").map((order) => html`<li title="Order #${order.id}, ${STATUS[order.status].toLowerCase()}">${house(order.id, order.status)}</li>`)}</ul>
      <p class="key small"><span><i></i>Still dark</span><span>${miniTruck()}Fuel on the way</span><span><i class="lit"></i>Has light</span></p>`);

    render($("next"), next.length > 0 && html`<h2>Send these first</h2><ul class="rows">${next.map((order) => html`<li><div class="row">${orderRow(order, `${order.customer_name}${dueAt(order)}, ${order.delivery_address}`, assign(order, drivers))}</div></li>`)}</ul>`);
    render($("owed"), stats.refunds_due.length > 0 && html`<h2>Money to give back</h2><ul class="lines">${stats.refunds_due.map((refund) => html`<li><b>${naira(refund.received_kobo)} on order #${refund.order_id}</b><span>${plain(refund.note ?? "")}, ${when(refund.settled_at)}</span></li>`)}</ul>`);

    render($("figures"), html`<section><h2>Sold</h2><p class="money">${naira(stats.revenue_kobo)}</p>
        <dl>${stats.delivered.map(({ fuel_type, quantity, unit }) => html`<div><dt>${FUELS[fuel_type].name}</dt><dd>${amount(quantity, unit)}</dd></div>`)}
        <div><dt>Could not be delivered</dt><dd>${UNDELIVERED}</dd></div><div><dt>Customers</dt><dd>${stats.customers}</dd></div></dl></section>
      <section><header><h2>In the tanks</h2><a class="link small" href="/admin/stock">Fill a tank</a></header>
        <div class="tanks">${stats.stock.map(({ fuel_type, quantity, unit }) => html`<p>${gauge(fuel_type, quantity / FULL_TANK)}<b>${amount(quantity, unit)}</b><small>${FUELS[fuel_type].name}</small></p>`)}</div></section>`);

    render($("log"), stats.recent_actions.length > 0 && html`<h2>What admins did last</h2><ul class="lines">${stats.recent_actions.map((entry) => html`<li><b>${plain(entry.action)}</b><span>${entry.admin_name}, ${when(entry.created_at)}</span></li>`)}</ul>`);
  }

  await load();
  const quietly = () => load().catch(() => {});
  onAssign(root, $("problem"), quietly, busy, signal);
  keepFresh(quietly, 10_000, signal);
}
