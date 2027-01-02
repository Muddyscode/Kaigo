/* Everything on the way in: signing in, registering, a forgotten password, a confirmed email. */

import { api, config } from "../api.js";
import { PEOPLE, auth, homeFor, login, loginAs, register } from "../auth.js";
import { logo } from "../drawings.js";
import { busy, html, onPress, plain, render } from "../html.js";
import { field, onSend } from "../parts.js";

export const PASSWORD_HINT = "8 or more characters, with a letter, a number and a symbol";

export const registerFields = html`
  ${field("Name", html`name="name" autocomplete="name" required minlength="2"`)}
  ${field("Phone", html`name="phone" type="tel" autocomplete="tel" required`, "Only the driver on your order sees it")}
  ${field("Email", html`name="email" type="email" autocomplete="email" required`)}
  ${field("Password", html`name="password" type="password" autocomplete="new-password" required minlength="8"`, PASSWORD_HINT)}`;

const email = field("Email", html`name="email" type="email" autocomplete="email" required`);
const submit = (words) => html`<div class="problem"></div><button class="button wide">${words}</button>`;

/* Each door has its title and form, and what sending it does. That returns where to go next, or the
   words that take the form's place. */
const DOORS = {
  "/login": ({ query, demo }) => ({
    title: "Sign in",
    body: html`
      ${auth.expired && html`<p class="note">Your login ended, so sign in again to carry on</p>`}
      ${demo && html`<div class="keys demo-keys" role="group" aria-label="Look around with one press">${["customer", "admin", "driver"].map((who) => html`<button type="button" data-do="enter" data-who="${who}">${PEOPLE[who].name}</button>`)}</div><p class="or small quiet">One press opens the demo, or use your own account</p>`}
      <form>${email}${field("Password", html`name="password" type="password" autocomplete="current-password" required`)}${submit("Sign in")}</form>`,
    links: [["/register", "Create an account"], ["/forgot", "Forgot password"]],
    async send(typed) {
      const { role } = await login(typed.email, typed.password);
      return query.has("order") && role === "USER" ? "/order" : homeFor(role);
    },
  }),
  "/register": () => ({
    title: "Create your account",
    body: html`<form>${registerFields}${submit("Register")}</form>`,
    links: [["/login", "I have an account"]],
    send: async (typed) => ((await register(typed)) ? "/order" : { title: "Check your email", words: `We sent a link to ${typed.email}, open it to finish and then sign in` }),
  }),
  "/forgot": () => ({
    title: "Forgot your password?",
    body: html`<form>${email}${submit("Send me a link")}</form>`,
    links: [["/login", "Back to sign in"]],
    send: async (typed) => ({ title: "Check your email", words: (await api("/auth/forgot-password", "POST", typed)).message }),
  }),
  "/reset-password": ({ query }) => ({
    title: "Choose a new password",
    body: html`<form>${field("New password", html`name="new_password" type="password" autocomplete="new-password" required minlength="8"`, `${PASSWORD_HINT}, and it signs you out everywhere`)}${submit("Save password")}</form>`,
    links: [["/login", "Sign in"]],
    async send(typed) {
      await api("/auth/reset-password", "POST", { token: query.get("token") ?? "", ...typed });
      return { title: "Password changed", words: "Sign in with the new one" };
    },
  }),
  // A press, not automatic: mail scanners open links, and would use the link up
  "/verify": ({ query }) => ({
    title: "Confirm your email",
    body: html`<form>${submit("Confirm my email")}</form>`,
    links: [["/login", "Sign in"]],
    async send() {
      await api("/auth/verify-email", "POST", { token: query.get("token") ?? "" });
      return { title: "Email confirmed", words: "You can sign in now" };
    },
  }),
};

export default async function door(root, { query, signal, go }) {
  const { demo_mode: demo } = await config();
  const { title, body, links, send } = DOORS[location.pathname]({ query, demo });
  render(root, html`<div class="door">
    <a class="picture" href="/"><img src="/img/energy.webp" alt="Kaigo Energy, home" width="1200" height="1200"></a>
    <div class="way-in">
      <a class="wide-only home" href="/" aria-label="Kaigo Energy, home">${logo}</a>
      <h1>${title}</h1>
      <div class="body">${body}</div>
      <p class="links">${links.map(([path, words]) => html`<a class="link" href="${path}">${words}</a>`)}</p>
    </div>
  </div>`);
  const problem = root.querySelector(".problem");

  onSend(
    root.querySelector("form"),
    (typed, button) =>
      busy(button, problem, async () => {
        const next = await send(typed);
        if (typeof next === "string") return go(next);
        root.querySelector("h1").textContent = next.title;
        render(root.querySelector(".body"), html`<p class="done" role="status">${plain(next.words)}</p>`);
      }),
    signal,
  );
  onPress(
    root,
    {
      enter: (button) =>
        busy(button, problem, async () => {
          const { role } = await loginAs(button.dataset.who);
          await go(query.has("order") && role === "USER" ? "/order" : homeFor(role));
        }),
    },
    signal,
  );
}
