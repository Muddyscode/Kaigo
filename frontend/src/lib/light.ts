import type { FuelType } from "../api/client";

/** What people here run, and roughly what it burns: liters an hour at a normal load, or kilos a day.
 *  Petrol and diesel: calculators.ng generator table. Gas: fahmanenergy.com for two hours of cooking. */
type Use = { id: string; name: string; size: string; burns: number };

const PETROL: Use[] = [
  { id: "small", name: "I better pass my neighbour", size: "1 kVA", burns: 0.4 },
  { id: "home", name: "Home gen", size: "3.5 kVA", burns: 1 },
  { id: "big", name: "Big gen", size: "5 kVA", burns: 1.5 },
];
const DIESEL: Use[] = [
  { id: "house", name: "House gen", size: "5 kVA", burns: 1.1 },
  { id: "compound", name: "Compound gen", size: "10 kVA", burns: 2 },
];
const GAS: Use[] = [
  { id: "few", name: "Small kitchen", size: "light meals", burns: 0.13 },
  { id: "family", name: "Family kitchen", size: "every day", burns: 0.35 },
  { id: "full", name: "Full house", size: "plenty frying", burns: 0.6 },
];

export const USES: Record<FuelType, { question: string; each: "hour" | "day"; choices: Use[]; usual: string }> = {
  PETROL_PMS: { question: "Which gen?", each: "hour", choices: PETROL, usual: "home" },
  DIESEL_AGO: { question: "Which gen?", each: "hour", choices: DIESEL, usual: "house" },
  GAS_LPG: { question: "Who are you cooking for?", each: "day", choices: GAS, usual: "family" },
};

export function useOf(fuel: FuelType, id: string): Use {
  const { choices, usual } = USES[fuel];
  return choices.find((use) => use.id === id) ?? choices.find((use) => use.id === usual)!;
}

/** Whole hours of light, or whole days of cooking. */
export function lasts(quantity: number, use: Use): number {
  return Math.floor(quantity / use.burns);
}

export function inWords(count: number, each: "hour" | "day"): string {
  const unit = count === 1 ? each : `${each}s`;
  return `${count.toLocaleString("en-NG")} ${unit} of ${each === "hour" ? "light" : "cooking"}`;
}
