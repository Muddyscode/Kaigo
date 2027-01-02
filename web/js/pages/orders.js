import { fuelPicture } from "../drawings.js";
import { FUELS, naira, when } from "../fuels.js";
import { html, render } from "../html.js";
import { arrow, orderList, orderRow } from "../parts.js";

export default async function orders(root, { signal }) {
  render(root, html`<div class="wrap"><header class="heading"><h1>Your orders</h1><a class="button" href="/order">Order now ${arrow}</a></header><div id="list"></div></div>`);
  await orderList(
    root.querySelector("#list"),
    {
      path: "/orders",
      row: (order) => html`<a class="row" href="/app/orders/${order.id}">${orderRow(order, `${naira(order.total_kobo)}, ${order.delivered_at ? when(order.delivered_at) : order.scheduled_time ? when(order.scheduled_time) : "as soon as possible"}`)}</a>`,
      empty: html`<div class="nothing">${fuelPicture("PETROL_PMS", FUELS.PETROL_PMS)}<p class="display">Order before they take light</p></div>`,
    },
    signal,
  );
}
