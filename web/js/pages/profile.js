import { api } from "../api.js";
import { auth, login, refresh } from "../auth.js";
import { busy, html, render } from "../html.js";
import { field, onSend } from "../parts.js";

export default function profile(root, { signal }) {
  function show() {
    const { name, phone, email, pending_email } = auth.user;
    render(root, html`<div class="wrap"><header class="heading"><h1>Profile</h1></header><div class="halves">
      <form class="sheet" id="about"><h2>About you</h2>
        ${field("Name", html`name="name" required minlength="2" value="${name}"`)}
        ${field("Phone", html`name="phone" type="tel" value="${phone}"`, "Only the driver on your order sees it")}
        <div class="problem"></div><button class="button">Save</button></form>
      <form class="sheet" id="signing-in"><h2>Signing in</h2>
        ${field("Email", html`name="email" type="email" required value="${email}"`)}
        ${pending_email && html`<p class="note">Open the link we sent to ${pending_email} to finish the change</p>`}
        ${field("New password", html`name="password" type="password" autocomplete="new-password" minlength="8"`, "Leave it empty to keep the one you have")}
        ${field("Current password", html`name="current_password" type="password" autocomplete="current-password" required`)}
        <div class="problem"></div><button class="button">Save</button></form>
    </div></div>`);
    onSend(root.querySelector("#about"), saveAbout, signal);
    onSend(root.querySelector("#signing-in"), saveSignIn, signal);
  }

  const save = async (form, button, work) => {
    if (!(await busy(button, form.querySelector(".problem"), work))) return;
    show();
    root.querySelector(`#${form.id} .button`).textContent = "Saved";
  };

  const saveAbout = ({ name, phone }, button) =>
    save(button.form, button, async () => {
      await api("/users/me", "PATCH", { name, phone: phone.trim() || null });
      await refresh();
    });

  const saveSignIn = ({ email, password, current_password }, button) =>
    save(button.form, button, async () => {
      const before = auth.user.email;
      const change = { current_password };
      if (email.trim().toLowerCase() !== before) change.email = email.trim();
      if (password) change.password = password;
      await api("/users/me", "PATCH", change);
      // A new password ends every login, this one included, so start a fresh one
      if (password) await login(before, password);
      else await refresh();
    });

  show();
}
