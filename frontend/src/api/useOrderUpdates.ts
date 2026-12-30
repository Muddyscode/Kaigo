import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { session } from "./client";

const REFUSED = [4401, 4404];

/** Refetches an order whenever the server says it changed. Returns whether the line is open. */
export function useOrderUpdates(orderId: string | undefined): boolean {
  const queries = useQueryClient();
  const [live, setLive] = useState(false);

  useEffect(() => {
    let socket: WebSocket;
    let retry: number;
    let failures = 0;
    let left = false;

    function connect() {
      const scheme = location.protocol === "https:" ? "wss" : "ws";
      socket = new WebSocket(`${scheme}://${location.host}/api/v1/ws/orders/${orderId}`);
      // Sent as a message: a token in the address would be written to server logs.
      socket.onopen = () => socket.send(JSON.stringify({ token: session.token() }));
      socket.onmessage = () => {
        failures = 0;
        setLive(true);
        // Also on the first message, to catch anything missed while disconnected.
        void queries.invalidateQueries({ queryKey: ["order", orderId] });
      };
      socket.onclose = ({ code }) => {
        setLive(false);
        if (left || REFUSED.includes(code)) return;
        retry = window.setTimeout(connect, Math.min(30_000, 1000 * 2 ** failures++));
      };
    }
    connect();
    return () => {
      left = true;
      window.clearTimeout(retry);
      socket.close();
    };
  }, [orderId, queries]);

  return live;
}
