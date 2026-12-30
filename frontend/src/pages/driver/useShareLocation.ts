import { useEffect, useState } from "react";
import { api } from "../../api/client";

const EVERY_MS = 5_000;
export type Source = "phone" | "demo";

/** A loop around Lekki, for showing the live map from a desk. */
function demoPoint(step: number) {
  const angle = step / 12;
  return { latitude: 6.4401 + Math.sin(angle) * 0.008, longitude: 3.4551 + Math.cos(angle) * 0.012 };
}

/** While a job is on the way, sends the driver's position every few seconds. Returns what went
 *  wrong, if anything. */
export function useShareLocation(orderId: string | undefined, active: boolean, source: Source): string | null {
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    if (!active) return;
    let position: { latitude: number; longitude: number } | null = null;
    let step = 0;
    let watch: number | undefined;
    setProblem(null);

    if (source === "phone") {
      if (!navigator.geolocation) {
        setProblem("This device can't share its location.");
        return;
      }
      watch = navigator.geolocation.watchPosition(
        ({ coords }) => {
          position = { latitude: coords.latitude, longitude: coords.longitude };
          setProblem(null);
        },
        (error) =>
          setProblem(
            error.code === error.PERMISSION_DENIED
              ? "Allow location for this site so the customer can follow you."
              : "Can't find your location right now.",
          ),
        { enableHighAccuracy: true, maximumAge: EVERY_MS },
      );
    }

    const send = () => {
      const point = source === "demo" ? demoPoint(step++) : position;
      if (point) {
        api(`/drivers/orders/${orderId}/location`, "POST", point).catch(() =>
          setProblem("Your last position didn't go through. Trying again."),
        );
      }
    };
    send();
    const timer = window.setInterval(send, EVERY_MS);
    return () => {
      window.clearInterval(timer);
      if (watch !== undefined) navigator.geolocation.clearWatch(watch);
    };
  }, [orderId, active, source]);

  return problem;
}
