import { API } from "./config.js";

const TOKEN = "kaigo_token";
/** The unfinished order, kept while its owner signs in or opens an email. */
export const DRAFT = "kaigo_draft";

export const session = {
  token: () => localStorage.getItem(TOKEN),
  save: (token) => localStorage.setItem(TOKEN, token),
  clear() {
    localStorage.removeItem(TOKEN);
    localStorage.removeItem(DRAFT); // it holds an address
  },
  /** Set by app.js. Runs when the server says the login is no longer valid. */
  onExpired() {},
};

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

/** The API sends a sentence, or a list of field problems when the input has the wrong shape. */
function readable(body) {
  const detail = body?.detail;
  if (typeof detail === "string") return detail;
  if (!Array.isArray(detail)) return "Something went wrong, please try again";
  return detail
    .map(({ loc, msg }) => {
      const field = String(loc?.at(-1) ?? "").replaceAll("_", " ");
      return `${field.charAt(0).toUpperCase()}${field.slice(1)}: ${msg?.replace("Value error, ", "")}`;
    })
    .join(". ");
}

export async function api(path, method = "GET", body) {
  const token = session.token();
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  let response;
  try {
    response = await fetch(`${API}/api/v1${path}`, { method, headers, body: body && JSON.stringify(body) });
  } catch {
    throw new ApiError("Can't reach Kaigo, check your connection", 0);
  }
  if (response.status === 204) return undefined;
  if (response.ok) return response.json();
  if (response.status === 401 && token) session.onExpired();
  if (response.status === 429) throw new ApiError("Too many tries, wait a minute and try again", 429);
  throw new ApiError(readable(await response.json().catch(() => null)), response.status);
}

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const GIVE_UP_MS = 150_000;

/** What this Kaigo offers. It is the first thing every page asks for, so it is also how a page finds
 *  out that a free host has put the API to sleep: it keeps asking until the API is up. */
let asked;
export function config() {
  asked ??= (async () => {
    const started = Date.now();
    for (;;) {
      try {
        return await api("/config");
      } catch (error) {
        const waking = error.status === 0 || error.status >= 502;
        if (!waking || Date.now() - started > GIVE_UP_MS) {
          asked = undefined;
          throw error;
        }
        await pause(2000);
      }
    }
  })();
  return asked;
}

/** Runs now, then every few seconds while somebody is looking, until the page is left. */
export function keepFresh(load, everyMs, signal) {
  let timer;
  const run = async () => {
    clearTimeout(timer);
    await load();
    if (!signal.aborted && !document.hidden) timer = setTimeout(run, everyMs);
  };
  document.addEventListener("visibilitychange", () => document.hidden || run(), { signal });
  signal.addEventListener("abort", () => clearTimeout(timer));
  return run();
}
