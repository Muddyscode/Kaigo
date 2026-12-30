import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, type FuelType, type OrderDetail } from "../../api/client";
import { useCatalog, useConfig } from "../../api/queries";
import { JerryCan } from "../../components/brand";
import { Button, Field, Heading, Problem, Waiting } from "../../components/ui";
import { liters, naira } from "../../lib/format";
import { submit } from "../auth/AuthPage";

const PRESETS = [10, 25, 50, 100];
const FULL_CAN = 100;

/** What a datetime-local input expects: this device's own time, without a zone. */
function localInput(date: Date): string {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

const hoursFromNow = (hours: number) => new Date(Date.now() + hours * 3_600_000);

export function NewOrder() {
  const navigate = useNavigate();
  const catalog = useCatalog();
  const config = useConfig();
  const [fuel, setFuel] = useState<FuelType>("PETROL_PMS");
  const [quantity, setQuantity] = useState("25");
  const [address, setAddress] = useState("");
  const [time, setTime] = useState(() => localInput(hoursFromNow(2)));

  const place = useMutation({
    mutationFn: () =>
      api<OrderDetail>("/orders", "POST", {
        fuel_type: fuel,
        quantity_liters: Number(quantity),
        delivery_address: address.trim(),
        scheduled_time: new Date(time).toISOString(),
      }),
    onSuccess: (order) => navigate(`/app/orders/${order.id}`),
  });

  if (!catalog.data) return <Waiting error={catalog.error} retry={catalog.refetch} />;
  const chosen = catalog.data.find((item) => item.fuel_type === fuel);
  const amount = Number(quantity) || 0;
  const total = Math.round(amount * (chosen?.price_per_liter_kobo ?? 0));
  const tooMuch = chosen !== undefined && amount > chosen.quantity_available_liters;

  return (
    <>
      <Heading>What do you need?</Heading>
      <form onSubmit={submit(place.mutate)} className="grid gap-8 md:grid-cols-[1fr_20rem] md:items-start">
        <div className="space-y-8">
          <fieldset>
            <legend className="sr-only">Fuel</legend>
            <div className="grid grid-cols-2 gap-3">
              {catalog.data.map((item) => (
                <label
                  key={item.fuel_type}
                  className="flex cursor-pointer items-center gap-4 rounded-2xl border-2 border-line bg-white p-4 transition has-checked:border-cobalt has-focus-visible:ring-3 has-focus-visible:ring-cobalt/40"
                >
                  <input
                    type="radio"
                    name="fuel"
                    className="sr-only"
                    checked={fuel === item.fuel_type}
                    onChange={() => setFuel(item.fuel_type)}
                  />
                  <JerryCan
                    fuel={item.fuel_type}
                    level={fuel === item.fuel_type ? 1 : 0.35}
                    className="hidden h-20 w-auto sm:block"
                  />
                  <span>
                    <span className="block font-display text-lg font-bold">{item.label}</span>
                    <span className="block text-sm text-muted">{naira(item.price_per_liter_kobo)} a liter</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <div>
            <Field label="Liters" type="number" inputMode="decimal" min={1} max={50000} step="0.01" required value={quantity} onValue={setQuantity} />
            <div className="mt-3 flex flex-wrap gap-2">
              {PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  aria-pressed={amount === preset}
                  onClick={() => setQuantity(String(preset))}
                  className="rounded-full border border-line bg-white px-4 py-1.5 text-sm transition hover:border-navy active:scale-95 aria-pressed:border-navy aria-pressed:bg-navy aria-pressed:text-white"
                >
                  {preset} L
                </button>
              ))}
            </div>
          </div>

          <label className="block text-sm font-medium">
            Where to
            <textarea
              required
              minLength={10}
              maxLength={500}
              rows={2}
              placeholder="House number, street, area, and a landmark"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="field font-normal"
            />
          </label>
          <Field label="When" type="datetime-local" required min={localInput(new Date())} value={time} onValue={setTime} />
        </div>

        <aside className="rounded-2xl bg-navy p-6 text-white md:sticky md:top-6">
          <JerryCan key={fuel} fuel={fuel} level={amount / FULL_CAN} className="mx-auto h-44 w-auto" />
          <p className="mt-5 text-sm text-white/70">
            {liters(amount)} of {chosen?.label.toLowerCase()}
          </p>
          <p className="text-4xl font-semibold tracking-tight tabular-nums" aria-live="polite">
            {naira(total)}
          </p>
          {tooMuch && (
            <p className="mt-2 text-sm text-solar">Only {liters(chosen.quantity_available_liters)} left right now.</p>
          )}
          <Button type="submit" look="go" busy={place.isPending} disabled={tooMuch} className="mt-5 w-full">
            Place order
          </Button>
          {config.data && (
            <p className="mt-3 text-xs text-white/60">
              You pay next. We hold the fuel for {config.data.order_expiry_minutes} minutes.
            </p>
          )}
          {place.error && (
            <div className="mt-4 rounded-xl bg-white">
              <Problem error={place.error} />
            </div>
          )}
        </aside>
      </form>
    </>
  );
}
