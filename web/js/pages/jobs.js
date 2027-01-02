import { api, keepFresh } from "../api.js";
import { deliverBy } from "../fuels.js";
import { html, render } from "../html.js";
import { orderRow } from "../parts.js";

const list = (jobs) => html`<ul class="rows">${jobs.map((job) => html`<li><a class="row" href="/driver/jobs/${job.id}">${orderRow(job, `${deliverBy(job)}, ${job.delivery_address}`)}</a></li>`)}</ul>`;

export default async function jobs(root, { signal }) {
  async function load() {
    const all = await api("/drivers/orders");
    const done = all.filter(({ status }) => status === "DELIVERED");
    const open = all.filter(({ status }) => status !== "DELIVERED");
    render(root, html`<div class="wrap"><header class="heading"><h1>Your jobs</h1></header>
      ${open.length ? list(open) : html`<div class="no-jobs"><img src="/img/helmet.webp" alt="" width="900" height="673"><p class="display">No open jobs</p></div>`}
      ${done.length > 0 && html`<h2 class="later">Delivered</h2>${list(done)}`}</div>`);
  }
  await load();
  keepFresh(() => load().catch(() => {}), 10_000, signal);
}
