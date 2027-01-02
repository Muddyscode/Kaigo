/* Which address shows which screen, who may see it, and the frame around it. */

import { config, session } from "./api.js";
import { PEOPLE, auth, homeFor, loginAs, logout, refresh } from "./auth.js";
import { icon, logo, pulling } from "./drawings.js";
import { busy, html, onPress, render, trouble } from "./html.js";

const $ = (id) => document.getElementById(id);

/* A screen is a function that fills an element. It gets what the address holds and a signal that
   ends when somebody leaves, so nothing keeps running behind the next screen. */
const SCREENS = [
  ["/order", { title: "Order", load: () => import("./pages/order.js") }],
  ["/app", { title: "Your orders", role: "USER", load: () => import("./pages/orders.js") }],
  ["/app/orders/:id", { title: "Your order", role: "USER", load: () => import("./pages/track.js") }],
  ["/app/profile", { title: "Profile", role: "USER", load: () => import("./pages/profile.js") }],
  ["/driver", { title: "Your jobs", role: "DRIVER", load: () => import("./pages/jobs.js") }],
  ["/driver/jobs/:id", { title: "Job", role: "DRIVER", load: () => import("./pages/job.js") }],
  ["/admin", { title: "Board", role: "ADMIN", load: () => import("./pages/board.js") }],
  ["/admin/orders", { title: "Orders", role: "ADMIN", load: () => import("./pages/dispatch.js") }],
  ["/admin/users", { title: "People", role: "ADMIN", load: () => import("./pages/people.js") }],
  ["/admin/stock", { title: "Stock", role: "ADMIN", load: () => import("./pages/stock.js") }],
  ...["/login", "/register", "/forgot", "/reset-password", "/verify"].map((path) => [path, { title: "Sign in", bare: true, load: () => import("./pages/door.js") }]),
];

const LINKS = {
  USER: [["/order", "Order now", "bolt"], ["/app", "Orders", "list"], ["/app/profile", "Profile", "person"]],
  DRIVER: [["/driver", "Jobs", "truck"]],
  ADMIN: [["/admin", "Board", "street"], ["/admin/orders", "Orders", "list"], ["/admin/users", "People", "people"], ["/admin/stock", "Stock", "tank"]],
};

function match(path) {
  const parts = path.split("/");
  for (const [pattern, screen] of SCREENS) {
    const names = pattern.split("/");
    if (names.length !== parts.length || !names.every((name, n) => name.startsWith(":") || name === parts[n])) continue;
    return { ...screen, id: parts[names.indexOf(":id")] };
  }
}

/* The screen on show keeps working until the next one is ready to take its place */
let current;
let coming;
let first = true;

/** Goes to an address inside Kaigo. The front page is a file of its own, so that one is loaded. */
export function go(address, { replace = false } = {}) {
  const url = new URL(address, location.href);
  if (url.pathname === "/") return location.assign(url);
  history[replace ? "replaceState" : "pushState"](null, "", url);
  return show();
}

async function show() {
  coming?.abort();
  const mine = (coming = new AbortController());
  const { signal } = mine;
  const query = new URLSearchParams(location.search);

  if (location.pathname === "/enter") {
    await loginAs(Object.hasOwn(PEOPLE, query.get("as")) ? query.get("as") : "customer");
    return go(homeFor(auth.user.role), { replace: true });
  }
  const screen = match(location.pathname.replace(/(.)\/$/, "$1"));
  if (!screen) return location.replace("/");
  if (screen.role && auth.user?.role !== screen.role) {
    return go(auth.user ? homeFor(auth.user.role) : "/login", { replace: true });
  }

  document.title = `${screen.title}, Kaigo`;
  document.body.classList.toggle("bare", Boolean(screen.bare));
  frame();
  const root = document.createElement("div");
  root.className = "screen";
  try {
    const { default: fill } = await screen.load();
    if (signal.aborted) return;
    await fill(root, { id: screen.id, query, signal, go });
  } catch (error) {
    if (signal.aborted) return;
    render(root, html`<div class="wrap sorry">${trouble(error)}<button class="button plain short" data-do="again">Try again</button></div>`);
    onPress(root, { again: show }, signal);
  }
  if (signal.aborted) return;
  current?.abort();
  current = mine;
  coming = undefined;
  $("screen").replaceChildren(root);
  if (!first) $("screen").focus({ preventScroll: true }); // so a screen reader starts at the new screen
  first = false;
  scrollTo(0, 0);
  root.dispatchEvent(new Event("shown"));
}

/** The demo bar, the links, and on a phone the tabs under the thumb */
function frame() {
  const { user } = auth;
  const links = user ? LINKS[user.role] : [];
  // An order belongs under Orders, and a job under Jobs
  const inside = links.findLast(([path]) => `${location.pathname}/`.startsWith(`${path}/`))?.[0];
  const anchors = (withIcon) => links.map(([path, label, name]) => html`<a href="${path}" ${path === inside && html`aria-current="page"`}>${withIcon && icon(name, 22)}${label}</a>`);
  const tabs = links.length > 1;

  render($("demo"), user && offer.demo_mode && html`<span class="small wide-only">Demo as</span>${Object.entries(PEOPLE).map(([who, { name, email }]) => html`<button type="button" data-do="become" data-who="${who}" aria-pressed="${user.email === email}">${name}</button>`)}<span id="demo-trouble"></span>`);
  render($("top"), html`<a href="${user ? homeFor(user.role) : "/"}" aria-label="Kaigo Energy, home">${logo}</a>
    <nav class="${tabs && "wide-only"}" aria-label="Kaigo">${anchors(false)}</nav>
    ${user ? html`<button type="button" class="leave" data-do="leave">${icon("out", 18)}Sign out</button>` : html`<a class="leave" href="/login?order">Sign in</a>`}`);
  render($("tabs"), tabs && anchors(true));
  document.body.classList.toggle("has-tabs", tabs);
}

onPress(document.body, {
  leave() {
    logout();
    go("/login");
  },
  become: (button) =>
    busy(button, $("demo-trouble"), async () => {
      await loginAs(button.dataset.who);
      await go(homeFor(auth.user.role));
    }),
});

document.addEventListener("click", (event) => {
  const link = event.target.closest("a[href]");
  if (!link || event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey) return;
  if (link.target || link.origin !== location.origin || link.pathname === "/") return;
  event.preventDefault();
  go(link.href);
});
addEventListener("popstate", show);

session.onExpired = () => {
  logout();
  auth.expired = true;
  go("/login");
};

/* Opening Kaigo. On a free host the API may have to wake up first, and then this says so. */
let offer = {};
async function open() {
  const slow = setTimeout(() => {
    document.body.classList.add("bare");
    render($("screen"), html`<section class="waking on-dark"><div><h1>Pulling the gen</h1>
      <p>Kaigo switches off when nobody is around, and needs about a minute to catch</p></div>${pulling()}</section>`);
  }, 1500);
  try {
    offer = await config();
    if (session.token()) await refresh().catch((error) => error.status === 401 || Promise.reject(error));
    clearTimeout(slow);
    const gen = document.querySelector(".pulling");
    if (gen) {
      gen.dataset.on = true;
      await new Promise((resolve) => setTimeout(resolve, 900)); // long enough to see the light come
    }
    await show();
  } catch (error) {
    clearTimeout(slow);
    render($("screen"), html`<div class="wrap sorry">${trouble(error)}<button class="button plain short" data-do="reopen">Try again</button></div>`);
  }
}
onPress($("screen"), { reopen: open });
open();
