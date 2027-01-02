import { html, render } from "./html.js";

const DIGITS = "0\n1\n2\n3\n4\n5\n6\n7\n8\n9";

/** Rolls a pump's figures round to `text`, each digit on its own reel, like ₦21,675. New reels start
 *  from zero. */
export function setFigures(element, text) {
  const shape = text.replace(/\d/g, "0");
  const from = element.dataset.shape;
  if (from !== shape) {
    element.dataset.shape = shape;
    render(element, html`${[...shape].map((character) => (character === "0" ? html`<span class="reel"><span style="--to:0">${DIGITS}</span></span>` : character))}`);
    element.offsetWidth; // so the browser sees zero first, and rolls from it
  }
  const reels = element.querySelectorAll(".reel span");
  [...text.replace(/\D/g, "")].forEach((digit, n) => reels[n].style.setProperty("--to", digit));
  element.setAttribute("role", "img");
  element.setAttribute("aria-label", text);
}
