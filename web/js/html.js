/* The few lines that take the place of a framework. */

class Markup {
  constructor(text) {
    this.text = text;
  }
  toString() {
    return this.text;
  }
}

const ENTITY = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

function safe(value) {
  if (value instanceof Markup) return value.text;
  if (Array.isArray(value)) return value.map(safe).join("");
  if (value === null || value === undefined || value === false) return "";
  return String(value).replace(/[&<>"']/g, (character) => ENTITY[character]);
}

/** html`<p>${name}</p>` escapes every value, so what a customer types can never become markup.
 *  Markup inside markup is left as it is. */
export function html(strings, ...values) {
  return new Markup(strings.reduce((text, part, n) => text + safe(values[n - 1]) + part));
}

const shown = new WeakMap();

/** Puts markup on the page, and does nothing when it is what the page already shows. A list that
 *  refreshes every few seconds therefore never closes a menu somebody has open. */
export function render(element, markup) {
  const text = safe(markup).trim();
  if (shown.get(element) === text) return false;
  shown.set(element, text);
  element.innerHTML = text;
  return true;
}

/** One listener for a whole page. `<button data-do="cancel">` runs actions.cancel(button, event). */
export function onPress(root, actions, signal) {
  root.addEventListener(
    "click",
    (event) => {
      const button = event.target.closest("[data-do]");
      if (button && root.contains(button)) actions[button.dataset.do]?.(button, event);
    },
    { signal },
  );
}

/** Keeps a button busy while its work runs, so nobody can order twice. Resolves to whether the work
 *  went well. What went wrong is written into `problem`, in the API's own words. */
export async function busy(button, problem, work) {
  if (button?.getAttribute("aria-busy") === "true") return false;
  button?.setAttribute("aria-busy", "true");
  render(problem, "");
  try {
    await work();
    return true;
  } catch (error) {
    render(problem, trouble(error));
    return false;
  } finally {
    button?.removeAttribute("aria-busy");
  }
}

/** Sentences from the API go one to a line, without their full stops. */
export const plain = (text) => String(text).trim().replace(/\.+$/, "");
const lines = (text) => plain(text).split(/\.\s+/);

export const trouble = (error) => html`<p class="trouble" role="alert">${lines(error.message).map((line) => html`<span>${line}</span>`)}</p>`;
