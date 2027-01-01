import { useMutation } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { api, type OrderDetail } from "../../api/client";
import { useCatalog, useConfig, useLastAddress } from "../../api/queries";
import { DRAFT, homeFor, useAuth } from "../../auth/AuthProvider";
import { useRegister } from "../../auth/useRegister";
import { CHOICE, FuelChoice, Presets, useLight } from "../../components/Picker";
import { Flats, WINDOWS } from "../../components/street";
import { Button, Card, Field, Icon, Problem, Waiting } from "../../components/ui";
import { amount, naira, when } from "../../lib/format";
import { USES } from "../../lib/light";
import { TextLink, submit } from "../auth/AuthPage";
import { DEMO_CUSTOMER } from "../auth/DemoSignIn";
import { RegisterFields } from "../auth/RegisterFields";
import { useDraft } from "./useDraft";

const EXAMPLE = "12 Admiralty Way, Lekki Phase 1. Opposite the bank, the blue gate";

/** What a datetime-local input expects: this device's own time, without a zone. */
function localInput(date: Date): string {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}
const inTwoHours = () => localInput(new Date(Date.now() + 2 * 3_600_000));

/** How people here describe a house. Each starts a phrase for the customer to finish. */
const LANDMARKS = ["Opposite", "Beside", "After the", "The gate is"];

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
  const where = useRef<HTMLTextAreaElement>(null);
  const light = useLight(draft.fuel, Number(draft.quantity) || 0, draft.use);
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

  function landmark(phrase: string) {
    const soFar = draft.address.trimEnd().replace(/[.,]$/, "");
    change({ address: soFar ? `${soFar}. ${phrase} ` : `${phrase} ` });
    where.current?.focus();
  }

  function next() {
    if (!askWho) return place.mutate(user ? "me" : "new");
    setStep("who");
    scrollTo({ top: 0 });
  }

  return (
    <form onSubmit={submit(next)} className="grid grid-cols-[minmax(0,1fr)] gap-8 md:grid-cols-[minmax(0,1fr)_20rem] md:items-start">
      {step === "who" && !user ? (
        <div className="animate-rise space-y-5">
          <h1 className="text-3xl md:text-5xl">Who is it for?</h1>
          {config?.demo_mode && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-cobalt p-5 text-white">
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
        <div className="space-y-9">
          <div className="space-y-4">
            <h1 className="text-3xl md:text-5xl">What has finished?</h1>
            <FuelChoice items={catalog.data} chosen={draft.fuel} choose={chooseFuel} />
          </div>

          <div className="space-y-3">
            <h2 className="text-xl">{USES[draft.fuel].question}</h2>
            <div className="grid gap-2 sm:grid-cols-3">
              {USES[draft.fuel].choices.map((use) => (
                <button
                  key={use.id}
                  type="button"
                  aria-pressed={light.chosen.id === use.id}
                  onClick={() => change({ use: use.id })}
                  className="flex items-baseline justify-between gap-3 rounded-2xl bg-white px-4 py-3 text-left ring-1 ring-line transition ring-inset hover:ring-navy active:scale-[0.98] aria-pressed:bg-cobalt/10 aria-pressed:ring-2 aria-pressed:ring-cobalt sm:flex-col sm:gap-0"
                >
                  <span className="leading-snug font-medium">{use.name}</span>
                  <span className="shrink-0 text-sm text-muted">{use.size}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <h2 className="text-xl">How much?</h2>
            <div className="overflow-hidden rounded-3xl bg-night text-white md:hidden">
              <LightSoFar {...light} each={USES[draft.fuel].each} />
            </div>
            <div className="flex flex-wrap items-end gap-3">
              <div className="w-28">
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
              </div>
              <Presets unit={chosen.unit} quantity={quantity} choose={(preset) => change({ quantity: String(preset) })} />
            </div>
          </div>

          <div className="space-y-3">
            <label className="block font-display text-xl font-bold tracking-tight">
              Where to
              <textarea
                ref={where}
                required
                minLength={10}
                maxLength={500}
                rows={3}
                autoComplete="street-address"
                placeholder="Street and area, then how you'd describe it to a friend"
                value={draft.address}
                onChange={(e) => change({ address: e.target.value })}
                className="field mt-3! font-sans font-normal tracking-normal"
              />
            </label>
            <div className="no-bar -mx-1 flex gap-2 overflow-x-auto px-1 py-1">
              {suggestion && draft.address !== suggestion && (
                <button type="button" onClick={() => change({ address: suggestion })} className={`${CHOICE} inline-flex max-w-64 shrink-0 items-center gap-1.5`}>
                  <Icon name="pin" size={16} className="text-cobalt" />
                  <span className="truncate">{config?.demo_mode ? "Use an example address" : suggestion}</span>
                </button>
              )}
              {LANDMARKS.map((phrase) => (
                <button key={phrase} type="button" onClick={() => landmark(phrase)} className={`${CHOICE} shrink-0`}>
                  {phrase}...
                </button>
              ))}
            </div>
          </div>

          <div role="group" aria-label="When" className="space-y-3">
            <h2 className="text-xl">When</h2>
            <div className="flex gap-2">
              <button type="button" aria-pressed={!draft.time} onClick={() => change({ time: "" })} className={`${CHOICE} inline-flex items-center gap-1.5`}>
                <Icon name="bolt" size={16} /> Now
              </button>
              <button type="button" aria-pressed={Boolean(draft.time)} onClick={() => change({ time: draft.time || inTwoHours() })} className={`${CHOICE} inline-flex items-center gap-1.5`}>
                <Icon name="clock" size={16} /> Pick a time
              </button>
            </div>
            {draft.time && (
              <div className="animate-rise">
                <Field label="Day and time" type="datetime-local" required min={localInput(new Date())} value={draft.time} onValue={(time) => change({ time })} />
              </div>
            )}
          </div>
        </div>
      )}

      {/* On a phone this is the bar that stays under the thumb, above the links. */}
      <aside className="overflow-hidden rounded-3xl bg-night text-white max-md:sticky max-md:bottom-[calc(var(--bar,0px)+0.75rem)] max-md:z-10 max-md:shadow-2xl max-md:shadow-night/40 md:sticky md:top-6">
        <div className="max-md:hidden">
          <LightSoFar {...light} each={USES[draft.fuel].each} />
        </div>
        <div className="p-4 md:p-6 md:pt-0">
          <div className="flex items-center justify-between gap-4 md:block">
            <p>
              <span className="block font-display text-2xl font-bold md:text-4xl" aria-live="polite">
                {naira(Math.round(quantity * chosen.unit_price_kobo))}
              </span>
              <span className="block text-sm text-white/70">
                {amount(quantity, chosen.unit)} of {chosen.label.toLowerCase()}, {draft.time ? when(draft.time) : "now"}
              </span>
            </p>
            <Button type="submit" look="go" busy={place.isPending && place.variables !== "demo"} disabled={tooMuch || place.isPending} className="shrink-0 md:mt-5 md:w-full">
              {askWho ? "Next" : "Place order"}
            </Button>
          </div>
          {tooMuch && <p className="mt-2 text-sm text-bulb">Only {amount(chosen.quantity_available, chosen.unit)} left right now.</p>}
          {config && (
            <p className="mt-2 text-xs text-white/70 md:mt-3">You pay after this. We hold the fuel for {config.order_expiry_minutes} minutes.</p>
          )}
          {place.error && (
            <div className="mt-4 rounded-xl bg-white">
              <Problem error={place.error} />
            </div>
          )}
        </div>
      </aside>
    </form>
  );
}

/** Every window is one hour of light, or one day of cooking. */
function LightSoFar({ count, words, each }: { count: number; words: string; each: "hour" | "day" }) {
  const days = Math.floor(count / 24);
  const more = each === "day" ? "More than three weeks" : days === 1 ? "A whole day and night" : `${days.toLocaleString("en-NG")} days and nights`;
  return (
    <div>
      <p className="p-5 pb-3 md:p-6 md:pb-4">
        <span className="block font-display text-2xl font-bold">About {words}</span>
        <span className="text-sm text-white/70">{count >= WINDOWS ? more : `Every window is one ${each}`}</span>
      </p>
      <Flats lit={count} className="mx-auto w-full max-w-xs" />
      <div className="h-5" />
    </div>
  );
}
