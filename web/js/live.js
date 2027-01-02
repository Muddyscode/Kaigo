import { API } from "./config.js";
import { session } from "./api.js";

const NOT_SIGNED_IN = 4401;
const NOT_FOUND = 4404;

/** Calls `changed` whenever the server says this order moved, and `line(open)` when the live line
 *  opens or drops. Drops are retried, a little later each time. */
export function followOrder(id, { changed, line }, signal) {
  let socket;
  let timer;
  let failures = 0;

  function connect() {
    const address = new URL(`${API}/api/v1/ws/orders/${id}`, location.href);
    address.protocol = address.protocol.replace("http", "ws");
    socket = new WebSocket(address);
    // Sent as a message: a token in the address would be written to server logs.
    socket.onopen = () => socket.send(JSON.stringify({ token: session.token() }));
    socket.onmessage = () => {
      failures = 0;
      line(true);
      changed(); // also on the first message, for anything missed while the line was down
    };
    socket.onclose = ({ code }) => {
      if (signal.aborted) return;
      line(false);
      if (code === NOT_SIGNED_IN || code === NOT_FOUND) return;
      timer = setTimeout(connect, Math.min(30_000, 1000 * 2 ** failures++));
    };
  }
  connect();
  signal.addEventListener("abort", () => {
    clearTimeout(timer);
    socket.close();
  });
}
