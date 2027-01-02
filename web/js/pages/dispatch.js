import { dueAt, naira } from "../fuels.js";
import { busy, html, render } from "../html.js";
import { assign, onAssign, orderList, orderRow, workingDrivers } from "../parts.js";

export default async function dispatch(root, { signal }) {
  render(root, html`<div class="wrap"><header class="heading"><h1>Orders</h1></header><div id="problem"></div><div id="list"></div></div>`);
  const drivers = await workingDrivers();
  const refresh = await orderList(
    root.querySelector("#list"),
    {
      path: "/admin/orders",
      row: (order) => html`<div class="row">${orderRow(order, `${naira(order.total_kobo)}, ${order.customer_name}${dueAt(order)}, ${order.delivery_address}`, assign(order, drivers))}</div>`,
      empty: html`<p class="quiet">No orders yet</p>`,
    },
    signal,
  );
  onAssign(root, root.querySelector("#problem"), () => refresh().catch(() => {}), busy, signal);
}
