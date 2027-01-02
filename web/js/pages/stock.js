import { api } from "../api.js";
import { gauge } from "../drawings.js";
import { FUELS, amount, units } from "../fuels.js";
import { busy, html, render } from "../html.js";
import { field, onSend } from "../parts.js";
import { FULL_TANK } from "./board.js";

export default async function stock(root, { signal }) {
  const tanks = await api("/admin/stock");
  render(root, html`<div class="wrap"><header class="heading"><h1>Stock</h1></header><div class="thirds">${tanks.map(({ fuel_type, unit }) => html`<form class="tank" data-fuel="${fuel_type}">
      <div class="can-level"></div><h2>${FUELS[fuel_type].name}</h2><p class="left-now"></p>
      ${field(`Set to, in ${units(unit).toLowerCase()}`, html`name="quantity" type="number" min="0" step="0.01" required`)}
      <div class="problem"></div><button class="button wide">Save</button></form>`)}</div></div>`);

  function show(form, { fuel_type, quantity, unit }) {
    form.querySelector(".left-now").textContent = `${amount(quantity, unit)} available`;
    // Drawn once. After that only the level moves, so the fuel is seen rising.
    const level = form.querySelector(".level");
    if (level) level.style.transform = `translateY(${282 - 264 * Math.min(1, quantity / FULL_TANK)}px)`;
    else render(form.querySelector(".can-level"), gauge(fuel_type, quantity / FULL_TANK));
  }

  root.querySelectorAll("form").forEach((form, n) => {
    show(form, tanks[n]);
    onSend(
      form,
      ({ quantity }, button) =>
        busy(button, form.querySelector(".problem"), async () => {
          await api(`/admin/stock/${tanks[n].fuel_type}`, "PUT", { quantity: Number(quantity) });
          show(form, (await api("/admin/stock")).find(({ fuel_type }) => fuel_type === tanks[n].fuel_type));
          form.reset();
        }),
      signal,
    );
  });
}
