import { useEffect, useState } from "react";
import type { FuelType } from "../../api/client";
import { DRAFT } from "../../auth/AuthProvider";

export type Draft = {
  fuel: FuelType;
  quantity: string;
  /** What it will run, from lib/light. Only for showing how long it lasts: the order doesn't keep it. */
  use: string;
  address: string;
  /** Empty means as soon as possible. Otherwise what a datetime-local input holds. */
  time: string;
};

const USUAL: Record<FuelType, string> = { PETROL_PMS: "25", DIESEL_AGO: "25", GAS_LPG: "12.5" };
const isFuel = (name: string | null): name is FuelType => name !== null && name in USUAL;

function begin(fromLink: URLSearchParams): Draft {
  const saved: Partial<Draft> = JSON.parse(localStorage.getItem(DRAFT) ?? "{}");
  const asked = fromLink.get("fuel");
  const fuel = isFuel(asked) ? asked : (saved.fuel ?? "PETROL_PMS");
  const quantity = fromLink.get("quantity") ?? (fuel === saved.fuel ? saved.quantity : undefined);
  return { fuel, quantity: quantity ?? USUAL[fuel], use: saved.use ?? "", address: saved.address ?? "", time: "" };
}

/** Survives leaving the page to sign in, or to open the email that confirms a new account. */
export function useDraft(fromLink: URLSearchParams) {
  const [draft, setDraft] = useState(() => begin(fromLink));
  useEffect(() => localStorage.setItem(DRAFT, JSON.stringify(draft)), [draft]);
  return {
    draft,
    change: (part: Partial<Draft>) => setDraft((before) => ({ ...before, ...part })),
    chooseFuel: (fuel: FuelType) => setDraft((before) => ({ ...before, fuel, quantity: USUAL[fuel] })),
  };
}
