import { api } from "../api.js";
import { busy, html, onPress, render } from "../html.js";
import { field, onSend } from "../parts.js";
import { PASSWORD_HINT } from "./door.js";

const ROLE = { ADMIN: "Admin", DRIVER: "Driver", USER: "Customer" };

export default async function people(root, { signal }) {
  render(root, html`<div class="wrap"><header class="heading"><h1>People</h1></header><div id="problem"></div><ul class="rows" id="list"></ul>
    <form class="sheet add"><h2>Add a driver</h2><div class="halves">
      ${field("Name", html`name="name" required minlength="2"`)}${field("Email", html`name="email" type="email" required`)}
      ${field("Phone", html`name="phone" type="tel"`)}${field("First password", html`name="password" type="password" autocomplete="new-password" required minlength="8"`, PASSWORD_HINT)}</div>
      <div class="problem"></div><button class="button">Add driver</button></form></div>`);
  const load = async () =>
    render(root.querySelector("#list"), (await api("/admin/users")).map(({ id, name, email, role, is_active }) => html`<li><div class="row person ${!is_active && "off"}"><span class="about"><b>${name}</b><small>${email}</small></span><span class="small">${ROLE[role]}${!is_active && ", switched off"}</span>
      <button type="button" class="button short ${is_active ? "stop" : "plain"}" data-do="flip" data-path="${id}/${is_active ? "deactivate" : "reactivate"}">${is_active ? "Switch off" : "Switch on"}</button></div></li>`));
  await load();

  onPress(root, { flip: (button) => busy(button, root.querySelector("#problem"), () => api(`/admin/users/${button.dataset.path}`, "POST").then(load)) }, signal);
  const form = root.querySelector("form");
  onSend(
    form,
    (typed, button) =>
      busy(button, form.querySelector(".problem"), async () => {
        await api("/admin/drivers", "POST", { ...typed, phone: typed.phone.trim() || null });
        form.reset();
        await load();
      }),
    signal,
  );
}
