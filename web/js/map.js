/* A small map: OpenStreetMap's tiles, the driver in the middle, and no library. */

import { html, onPress, render } from "./html.js";

const TILE = 256;
const MIN = 11;
const MAX = 17;

/** Where a place is on the whole world's map, in pixels at this zoom (Web Mercator) */
function toPixels(latitude, longitude, zoom) {
  const size = TILE * 2 ** zoom;
  const sine = Math.sin((latitude * Math.PI) / 180);
  return { x: ((longitude + 180) / 360) * size, y: (0.5 - Math.log((1 + sine) / (1 - sine)) / (4 * Math.PI)) * size };
}

/** Draws an empty map in `box`. `moveTo` brings the driver to the middle, gliding when it is near. */
export function drawMap(box, signal) {
  render(box, html`<div class="tiles"></div><img class="driver" src="/favicon.svg" alt="Driver" width="44" height="44">
    <div class="zoom"><button type="button" data-do="closer" aria-label="Closer"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16M12 4v16"/></svg></button><button type="button" data-do="further" aria-label="Further"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16"/></svg></button></div>
    <a class="credit" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap</a>`);
  box.classList.add("map");
  const tiles = box.querySelector(".tiles");
  const driver = box.querySelector(".driver");
  const shown = new Map();
  let zoom = 15;
  let place;
  let origin; // the whole-world pixel where the tiles are laid from, so numbers stay small
  const drag = { x: 0, y: 0 };

  function draw(glide) {
    if (!place || !box.clientWidth) return;
    const at = toPixels(place.latitude, place.longitude, zoom);
    origin ??= { x: Math.floor(at.x), y: Math.floor(at.y) };
    const left = at.x - box.clientWidth / 2 - drag.x;
    const top = at.y - box.clientHeight / 2 - drag.y;
    for (const moving of [tiles, driver]) moving.classList.toggle("glide", glide);
    tiles.style.transform = `translate(${origin.x - left}px, ${origin.y - top}px)`;
    driver.style.transform = `translate(${drag.x}px, ${drag.y}px)`;

    // One tile more than fits on every side, so a glide never shows an edge
    const needed = new Set();
    for (let x = Math.floor(left / TILE) - 1; x <= (left + box.clientWidth) / TILE + 1; x += 1) {
      for (let y = Math.floor(top / TILE) - 1; y <= (top + box.clientHeight) / TILE + 1; y += 1) {
        const name = `${zoom}/${x}/${y}`;
        needed.add(name);
        if (shown.has(name)) continue;
        const tile = new Image(TILE, TILE);
        tile.alt = "";
        tile.draggable = false;
        tile.src = `https://tile.openstreetmap.org/${name}.png`;
        tile.style.transform = `translate(${x * TILE - origin.x}px, ${y * TILE - origin.y}px)`;
        shown.set(name, tile);
        tiles.append(tile);
      }
    }
    for (const [name, tile] of shown) {
      if (needed.has(name)) continue;
      tile.remove();
      shown.delete(name);
    }
  }

  function zoomBy(step) {
    zoom = Math.min(MAX, Math.max(MIN, zoom + step));
    origin = undefined;
    drag.x = drag.y = 0;
    draw(false);
  }
  onPress(box, { closer: () => zoomBy(1), further: () => zoomBy(-1) }, signal);

  let from;
  box.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a")) return;
    from = { x: event.clientX - drag.x, y: event.clientY - drag.y };
    box.setPointerCapture(event.pointerId);
  });
  box.addEventListener("pointermove", (event) => {
    if (!from) return;
    drag.x = event.clientX - from.x;
    drag.y = event.clientY - from.y;
    draw(false);
  });
  for (const end of ["pointerup", "pointercancel"]) box.addEventListener(end, () => (from = undefined));
  const resized = new ResizeObserver(() => draw(false));
  resized.observe(box);
  signal.addEventListener("abort", () => resized.disconnect());

  return {
    moveTo(latitude, longitude) {
      const near = place && Math.hypot(latitude - place.latitude, longitude - place.longitude) < 0.02;
      if (place?.latitude === latitude && place.longitude === longitude) return;
      place = { latitude, longitude };
      if (!near) origin = undefined;
      draw(Boolean(near));
    },
  };
}
