import type { CatalogItem, FuelType } from "../api/client";
import { EACH, amount, naira } from "../lib/format";
import { USES, inWords, lasts, useOf } from "../lib/light";
import { FuelPicture } from "./brand";

export const PRESETS: Record<string, number[]> = { L: [10, 25, 50, 100], kg: [3, 5, 12.5, 25] };

export const CHOICE =
  "rounded-full border border-line bg-white px-4 py-2 text-sm font-medium transition hover:border-navy active:scale-95 aria-pressed:border-navy aria-pressed:bg-navy aria-pressed:text-white";

/** The three fuels, as they look when they reach you. */
export function FuelChoice({ items, chosen, choose }: { items: CatalogItem[]; chosen: FuelType; choose: (fuel: FuelType) => void }) {
  return (
    <fieldset>
      <legend className="sr-only">Fuel</legend>
      <div className="grid grid-cols-3 gap-2">
        {items.map((item) => (
          <label
            key={item.fuel_type}
            className="group relative flex cursor-pointer flex-col items-center rounded-2xl bg-white px-1 pt-3 pb-3 text-center ring-1 ring-line transition ring-inset hover:bg-cobalt/8 has-checked:bg-cobalt/10 has-checked:ring-2 has-checked:ring-cobalt has-focus-visible:ring-3 has-focus-visible:ring-cobalt/50"
          >
            <input
              type="radio"
              name="fuel"
              className="peer sr-only"
              checked={chosen === item.fuel_type}
              onChange={() => choose(item.fuel_type)}
            />
            <FuelPicture
              fuel={item.fuel_type}
              className="h-20 w-auto origin-bottom transition duration-300 ease-[cubic-bezier(.3,1.6,.5,1)] group-hover:-rotate-3 peer-checked:-translate-y-1 peer-checked:scale-112"
            />
            <span className="mt-2.5 block text-sm leading-tight font-semibold">{item.label}</span>
            <span className="mt-0.5 block text-xs text-muted">
              {naira(item.unit_price_kobo)} {EACH[item.unit]}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Presets({ unit, quantity, choose }: { unit: string; quantity: number; choose: (quantity: number) => void }) {
  return (
    <div className="no-bar -mx-1 flex gap-2 overflow-x-auto px-1 py-1">
      {PRESETS[unit].map((preset) => (
        <button key={preset} type="button" aria-pressed={quantity === preset} onClick={() => choose(preset)} className={`${CHOICE} shrink-0`}>
          {amount(preset, unit)}
        </button>
      ))}
    </div>
  );
}

/** What the fuel turns into. Nobody wants liters. */
export function useLight(fuel: FuelType, quantity: number, use: string) {
  const chosen = useOf(fuel, use);
  const { each } = USES[fuel];
  const count = lasts(quantity, chosen);
  return { chosen, count, words: inWords(count, each) };
}
