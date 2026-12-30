import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { api, type OrderDetail } from "../../api/client";
import { useCatalog, useConfig, useLastAddress } from "../../api/queries";
import { DRAFT, homeFor, useAuth } from "../../auth/AuthProvider";
import { useRegister } from "../../auth/useRegister";
import { FuelPicture, Gauge } from "../../components/brand";
import { Button, Card, Field, Icon, Problem, Waiting } from "../../components/ui";
import { EACH, amount, naira, when } from "../../lib/format";
import { TextLink, submit } from "../auth/AuthPage";
import { DEMO_CUSTOMER } from "../auth/DemoSignIn";
import { RegisterFields } from "../auth/RegisterFields";
import { useDraft } from "./useDraft";

const PRESETS: Record<string, number[]> = { L: [10, 25, 50, 100], kg: [3, 5, 12.5, 25] };
const FULL: Record<string, number> = { L: 100, kg: 25 };
const EXAMPLE = "12 Admiralty Way, Lekki Phase 1, beside the bank";

/** What a datetime-local input expects: this device's own time, without a zone. */
function localInput(date: Date): string {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}
const inTwoHours = () => localInput(new Date(Date.now() + 2 * 3_600_000));

const CHOICE =
  "rounded-full border border-line bg-white px-4 py-1.5 text-sm transition hover:border-navy active:scale-95 aria-pressed:border-navy aria-pressed:bg-navy aria-pressed:text-white";

/** Open to everyone. A new customer says what they need first and who they are last. */
export function NewOrder() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const catalog = useCatalog();
  const config = useConfig().data;
  const { draft, change, chooseFuel } = useDraft(params);
  const [step, setStep] = useState<"what" | "who">("what");
  const account = useRegister();
  const lastAddress = useLastAddress(user?.role === "USER").data;

  const place = useMutation({
    mutationFn: async (as: "me" | "new" | "demo") => {
      if (as === "demo") await login(DEMO_CUSTOMER, config?.demo_password ?? "");
      if (as === "new" && (await account.register()) === "check-email") return null;
      return api<OrderDetail>("/orders", "POST", {
        fuel_type: draft.fuel,
        quantity: Number(draft.quantity),
        delivery_address: draft.address.trim(),
        scheduled_time: draft.time ? new Date(draft.time).toISOString() : null,
      });
    },
    onSuccess: (order) => {
      if (!order) return;
      localStorage.removeItem(DRAFT);
      navigate(`/app/orders/${order.id}`);
    },
  });

  if (user && user.role !== "USER") return <Navigate to={homeFor(user.role)} replace />;
  if (!catalog.data) return <Waiting error={catalog.error} retry={catalog.refetch} />;
  if (place.data === null) {
    return (
      <Card className="mx-auto max-w-md p-8">
        <h1 className="text-3xl">Check your email</h1>
        <p className="mt-3 text-muted">
          We sent a link to {account.details.email}. Open it on this device and sign in: your order is saved here.
        </p>
      </Card>
    );
  }

  const chosen = catalog.data.find((item) => item.fuel_type === draft.fuel) ?? catalog.data[0];
  const quantity = Number(draft.quantity) || 0;
  const tooMuch = quantity > chosen.quantity_available;
  const askWho = !user && step === "what";
  // In the demo everyone shares one customer, so the last address is a stranger's.
  const suggestion = config?.demo_mode ? EXAMPLE : lastAddress;

  function next() {
    if (!askWho) return place.mutate(user ? "me" : "new");
    setStep("who");
    scrollTo({ top: 0 });
  }

  return (
    <form onSubmit={submit(next)} className="grid gap-8 md:grid-cols-[1fr_20rem] md:items-start">
      {step === "who" && !user ? (
        <div className="animate-rise space-y-5">
          <h1 className="text-3xl md:text-4xl">Who is it for?</h1>
          {config?.demo_mode && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-cobalt p-5 text-white">
              <p className="font-medium">Only looking around?</p>
              <Button look="go" size="sm" busy={place.isPending && place.variables === "demo"} disabled={place.isPending} onClick={() => place.mutate("demo")}>
                Use the demo customer
              </Button>
            </div>
          )}
          <Card className="space-y-4 p-6">
            <RegisterFields {...account} />
          </Card>
          <p className="flex flex-wrap justify-between gap-3 text-sm text-muted">
            <button type="button" onClick={() => setStep("what")} className="inline-flex items-center gap-1.5 font-medium hover:text-navy">
              <Icon name="back" size={16} /> Change the order
            </button>
            <span>
              Ordered before? <TextLink to="/login?order">Sign in</TextLink>
            </span>
          </p>
        </div>
      ) : (
        <div className="space-y-8">
          <h1 className="text-3xl md:text-4xl">What do you need?</h1>
          <fieldset>
            <legend className="sr-only">Fuel</legend>
            <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
              {catalog.data.map((item) => (
                <label
                  key={item.fuel_type}
                  className="group flex cursor-pointer flex-col items-center rounded-2xl border-2 border-line bg-white px-2 pt-5 pb-4 text-center transition hover:border-muted has-checked:border-cobalt has-checked:bg-cobalt/5 has-focus-visible:ring-3 has-focus-visible:ring-cobalt/40"
                >
                  <input
                    type="radio"
                    name="fuel"
                    className="peer sr-only"
                    checked={draft.fuel === item.fuel_type}
                    onChange={() => chooseFuel(item.fuel_type)}
                  />
                  <FuelPicture
                    fuel={item.fuel_type}
                    className="h-24 w-auto origin-bottom transition duration-300 group-hover:-rotate-3 peer-checked:scale-110 sm:h-36"
                  />
                  <span className="mt-4 block font-display leading-tight font-bold sm:text-lg">{item.label}</span>
                  <span className="mt-1 block text-xs text-muted sm:text-sm">
                    {naira(item.unit_price_kobo)} {EACH[item.unit]}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <div>
            <Field
              label={chosen.unit === "kg" ? "Kilos" : "Liters"}
              type="number"
              inputMode="decimal"
              min={1}
              max={50000}
              step="0.01"
              required
              value={draft.quantity}
              onValue={(value) => change({ quantity: value })}
            />
            <div className="mt-3 flex flex-wrap gap-2">
              {PRESETS[chosen.unit].map((preset) => (
                <button key={preset} type="button" aria-pressed={quantity === preset} onClick={() => change({ quantity: String(preset) })} className={CHOICE}>
                  {amount(preset, chosen.unit)}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium">
              Where to
              <textarea
                required
                minLength={10}
                maxLength={500}
                rows={2}
                autoComplete="street-address"
                placeholder="House number, street, area, and a landmark"
                value={draft.address}
                onChange={(e) => change({ address: e.target.value })}
                className="field font-normal"
              />
            </label>
            {suggestion && draft.address !== suggestion && (
              <button type="button" onClick={() => change({ address: suggestion })} className={`${CHOICE} mt-2 inline-flex max-w-full items-center gap-2`}>
                <Icon name="pin" size={16} className="text-cobalt" />
                <span className="truncate">{config?.demo_mode ? "Use an example address" : suggestion}</span>
              </button>
            )}
          </div>

          <div role="group" aria-label="When">
            <p className="text-sm font-medium">When</p>
            <div className="mt-2 flex gap-2">
              <button type="button" aria-pressed={!draft.time} onClick={() => change({ time: "" })} className={`${CHOICE} inline-flex items-center gap-1.5`}>
                <Icon name="bolt" size={16} /> Now
              </button>
              <button type="button" aria-pressed={Boolean(draft.time)} onClick={() => change({ time: draft.time || inTwoHours() })} className={`${CHOICE} inline-flex items-center gap-1.5`}>
                <Icon name="clock" size={16} /> Pick a time
              </button>
            </div>
            {draft.time && (
              <div className="mt-3 animate-rise">
                <Field label="Day and time" type="datetime-local" required min={localInput(new Date())} value={draft.time} onValue={(time) => change({ time })} />
              </div>
            )}
          </div>
        </div>
      )}

      <aside className="rounded-2xl bg-navy p-6 text-white md:sticky md:top-6">
        <Gauge key={draft.fuel} fuel={draft.fuel} level={quantity / FULL[chosen.unit]} className="mx-auto h-44 w-auto" />
        <p className="mt-5 text-sm text-white/70">
          {amount(quantity, chosen.unit)} of {chosen.label.toLowerCase()}, {draft.time ? when(draft.time) : "now"}
        </p>
        <p className="text-4xl font-semibold tracking-tight tabular-nums" aria-live="polite">
          {naira(Math.round(quantity * chosen.unit_price_kobo))}
        </p>
        {tooMuch && (
          <p className="mt-2 text-sm text-solar">Only {amount(chosen.quantity_available, chosen.unit)} left right now.</p>
        )}
        <Button type="submit" look="go" busy={place.isPending && place.variables !== "demo"} disabled={tooMuch || place.isPending} className="mt-5 w-full">
          {askWho ? "Next" : "Place order"}
        </Button>
        {config && (
          <p className="mt-3 text-xs text-white/70">
            You pay after this. We hold the fuel for {config.order_expiry_minutes} minutes.
          </p>
        )}
        {place.error && (
          <div className="mt-4 rounded-xl bg-white">
            <Problem error={place.error} />
          </div>
        )}
      </aside>
    </form>
  );
}
