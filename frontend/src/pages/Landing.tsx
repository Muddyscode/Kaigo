import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import type { FuelType, OrderStatus } from "../api/client";
import { useCatalog, useConfig } from "../api/queries";
import cap from "../assets/cap.webp";
import container from "../assets/container.webp";
import helmet from "../assets/helmet.webp";
import polo from "../assets/polo-front.webp";
import tanker from "../assets/tanker.webp";
import truck from "../assets/truck-cobalt.webp";
import { homeFor, useAuth } from "../auth/AuthProvider";
import { Changeover } from "../components/Changeover";
import { FuelChoice, Presets, useLight } from "../components/Picker";
import { Logo } from "../components/brand";
import { Street, Trip } from "../components/street";
import { Icon, buttonLook } from "../components/ui";
import { naira } from "../lib/format";
import { DemoSignIn } from "./auth/DemoSignIn";

const USUAL: Record<FuelType, number> = { PETROL_PMS: 25, DIESEL_AGO: 50, GAS_LPG: 12.5 };
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export function Landing() {
  const { user } = useAuth();
  const demo = useConfig().data?.demo_mode;
  const mine = user ? homeFor(user.role) : null;
  const [on, setOn] = useState(still);
  const touched = useRef(false);

  // Whoever doesn't find the switch still sees the light come back.
  useEffect(() => {
    const timer = window.setTimeout(() => touched.current || setOn(true), 3200);
    return () => window.clearTimeout(timer);
  }, []);
  const light = (next: boolean) => {
    touched.current = true;
    setOn(next);
  };

  return (
    <div className="min-h-dvh overflow-x-clip bg-white">
      <div className={`relative text-white transition-colors duration-1000 ${on ? "bg-[#0d1e3f]" : "bg-night"}`}>
        <header className="relative z-10 mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
          <Logo className="text-white" />
          <Link to={mine ?? "/login"} className="rounded-full border border-white/30 px-4 py-1.5 text-sm font-medium transition hover:border-white hover:bg-white/10">
            {mine ? "My account" : "Sign in"}
          </Link>
        </header>

        <div className="relative z-10 mx-auto grid max-w-6xl gap-x-10 px-5 md:grid-cols-[1fr_24rem] lg:gap-x-20">
          <section className="pt-4 md:pt-14">
            <h1 className="sr-only">Kaigo. Never run out of power again.</h1>
            <p aria-hidden="true" className="grid font-display text-[min(3.1rem,12.6vw)] leading-[0.95] font-extrabold tracking-tight md:text-6xl lg:text-7xl">
              <span className={`col-start-1 row-start-1 transition duration-300 ${on ? "translate-y-2 opacity-0" : ""}`}>They've taken light again.</span>
              <span className={`col-start-1 row-start-1 transition duration-300 ${on ? "" : "-translate-y-2 opacity-0"}`}>
                Up <span className="text-neon">Kaigo!</span>
                <br />
                We have light.
              </span>
            </p>
            <p className="mt-4 max-w-sm text-lg text-white/80">Petrol, diesel and cooking gas, brought to your gate. Pay, then watch it come.</p>
            <div className="mt-6 flex items-center gap-4">
              <Changeover on={on} flip={() => light(!on)} className="w-36 md:w-52" />
              <p className="max-w-32 text-sm text-white/70">{on ? "Everybody's fan is turning." : "Flip the changeover."}</p>
            </div>
          </section>
          <div className="order-last -mt-10 pb-10 md:order-none md:mt-4 md:mb-60 md:pb-0">
            <QuickOrder wake={() => light(true)} />
          </div>
          <div className="pointer-events-none -mx-5 -mt-4 h-60 md:mt-0 md:absolute md:inset-x-[calc(50%-50vw)] md:bottom-0 md:-z-10 md:mx-0 md:h-[21rem]">
            <Street on={on} />
          </div>
        </div>
      </div>

      <main>
        {demo && !user && (
          <section className="border-b border-line">
            <div className="mx-auto grid max-w-6xl gap-5 px-5 py-8 md:grid-cols-[1fr_2.2fr] md:items-center">
              <div>
                <h2 className="text-xl">Look around with one press</h2>
                <p className="mt-1 text-sm text-muted">A demo: no real fuel or money moves. Switch sides any time from the bar on top.</p>
              </div>
              <DemoSignIn />
            </div>
          </section>
        )}

        <FollowIt />

        <section className="mx-auto grid max-w-6xl gap-5 px-5 pb-20 md:grid-cols-2 md:pb-28">
          <Directions />
          <Gate />
        </section>

        <section className="mx-auto grid max-w-6xl gap-5 px-5 pb-20 md:grid-cols-[1.9fr_1fr] md:pb-28">
          <Link to="/order?fuel=DIESEL_AGO&quantity=1000" className="group relative flex h-96 items-end overflow-hidden rounded-3xl text-white">
            <img src={tanker} alt="A Kaigo tanker at the roadside" width={1800} height={720} loading="lazy" className="absolute inset-0 size-full object-cover object-[46%_50%] transition-transform duration-700 group-hover:scale-104" />
            <span className="relative w-full bg-linear-to-t from-night via-night/80 to-transparent p-6 pt-28 md:p-8 md:pt-28">
              <span className="block font-display text-3xl font-bold md:text-4xl">One gen for the whole estate?</span>
              <span className="mt-2 flex items-center gap-2 text-white/85">
                Send a tanker, up to 50,000 L <Icon name="arrow" className="transition-transform group-hover:translate-x-1" />
              </span>
            </span>
          </Link>
          <Link to="/order?fuel=DIESEL_AGO&quantity=5000" className="group relative flex h-96 items-start overflow-hidden rounded-3xl bg-[#ff8000] text-navy">
            <img src={container} alt="A Kaigo container hanging from a crane" width={1000} height={1000} loading="lazy" className="absolute inset-x-0 -bottom-6 w-full origin-top transition-transform duration-700 ease-out group-hover:rotate-1" />
            <span className="relative w-full bg-linear-to-b from-[#ff8000] from-60% to-transparent p-6 pb-10">
              <span className="block font-display text-2xl font-bold">Running a site?</span>
              <span className="mt-1 flex items-center gap-2">
                Diesel before the men arrive <Icon name="arrow" className="transition-transform group-hover:translate-x-1" />
              </span>
            </span>
          </Link>
        </section>
      </main>

      {/* The blues are the truck picture's own, so the picture has no visible border. */}
      <section className="overflow-hidden bg-[#002d94] text-white">
        <div className="mx-auto max-w-6xl px-5 pt-16 pb-6 text-center md:pt-24">
          <h2 className="text-4xl leading-none font-extrabold md:text-7xl">Never run out <br className="max-md:hidden" />of power again</h2>
          <Link to={user && user.role !== "USER" ? mine! : "/order"} className={`${buttonLook("go")} group mt-8`}>
            {user && user.role !== "USER" ? "Go to my account" : "Start an order"} <Icon name="arrow" className="transition-transform group-hover:translate-x-1" />
          </Link>
        </div>
        <div className="bg-linear-to-b from-[#002d94] to-[#003ca4]">
          <img src={truck} alt="A Kaigo truck in cobalt and orange" width={1200} height={468} loading="lazy" className="drive-by mx-auto w-full max-w-4xl" />
        </div>
      </section>

      <footer className="bg-navy text-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-end justify-between gap-8 px-5 py-12">
          <div>
            <Logo className="text-white" />
            <p className="mt-5 max-w-sm text-sm text-white/70">Kaizen, getting a little better every day, and on the go. That is where the name comes from.</p>
          </div>
          <p className="text-sm text-white/70">
            A portfolio project, not a running business.{" "}
            <a href="https://github.com/Muddyscode/Kaigo" className="font-medium text-white underline underline-offset-4">
              Read the code
            </a>
          </p>
        </div>
      </footer>
    </div>
  );
}

/** A real order, started from the front door. */
function QuickOrder({ wake }: { wake: () => void }) {
  const catalog = useCatalog();
  const [fuel, setFuel] = useState<FuelType>("PETROL_PMS");
  const [quantity, setQuantity] = useState(USUAL.PETROL_PMS);
  const { chosen, words } = useLight(fuel, quantity, "");
  const item = catalog.data?.find((entry) => entry.fuel_type === fuel);
  return (
    <div className="min-h-96 rounded-3xl bg-white p-4 text-navy shadow-2xl shadow-night/50 sm:p-5">
      {catalog.data && item && (
        <div className="animate-rise">
          <h2 className="mb-3 text-xl">What has finished?</h2>
          <FuelChoice
            items={catalog.data}
            chosen={fuel}
            choose={(next) => {
              setFuel(next);
              setQuantity(USUAL[next]);
              wake();
            }}
          />
          <div className="mt-3">
            <Presets
              unit={item.unit}
              quantity={quantity}
              choose={(next) => {
                setQuantity(next);
                wake();
              }}
            />
          </div>
          <div className="mt-3 flex items-end justify-between gap-4 border-t border-dashed border-line pt-4">
            <p className="text-sm text-muted">
              <span className="block font-semibold text-navy">About {words}</span>
              {chosen.name}, {chosen.size}
            </p>
            <p className="font-display text-2xl font-bold" aria-live="polite">{naira(Math.round(quantity * item.unit_price_kobo))}</p>
          </div>
          <Link to={`/order?fuel=${fuel}&quantity=${quantity}`} className={`${buttonLook("go")} group mt-4 w-full`}>
            Order now <Icon name="arrow" className="transition-transform group-hover:translate-x-1" />
          </Link>
        </div>
      )}
    </div>
  );
}

const SCENES: { status: OrderStatus; title: string; text: string; live: string; sub: string }[] = [
  { status: "PAID", title: "Pay, and your fuel is set aside", text: "Nobody else can buy it. If we can't bring it, your money comes back.", live: "Finding a driver", sub: "25 L of petrol is yours" },
  { status: "ACCEPTED", title: "A driver takes it", text: "You see the name, and the shirt to look for.", live: "Tunde has your order", sub: "Loading at the station" },
  { status: "IN_PROGRESS", title: "The light follows it home", text: "The street comes on as the tanker gets closer. The real map is underneath.", live: "On the way", sub: "To the blue gate" },
  { status: "DELIVERED", title: "Up Kaigo!", text: "The whole house knows before you do.", live: "Up Kaigo!", sub: "About 25 hours of light" },
];

function FollowIt() {
  const [step, setStep] = useState(0);
  const [held, setHeld] = useState(still);
  const box = useRef<HTMLElement>(null);

  useEffect(() => {
    if (held) return;
    let timer: number;
    const watch = new IntersectionObserver(
      ([entry]) => {
        window.clearInterval(timer);
        if (entry.isIntersecting) timer = window.setInterval(() => setStep((now) => (now + 1) % SCENES.length), 3600);
      },
      { threshold: 0.35 },
    );
    if (box.current) watch.observe(box.current);
    return () => {
      watch.disconnect();
      window.clearInterval(timer);
    };
  }, [held]);

  const scene = SCENES[step];
  return (
    <section ref={box} className="mx-auto grid max-w-6xl gap-10 px-5 py-16 md:grid-cols-[1.15fr_1fr] md:items-center md:gap-16 md:py-28">
      <div className="overflow-hidden rounded-3xl bg-night text-white">
        <Trip status={scene.status} className="w-full" />
        <div key={step} className="flex animate-rise items-end justify-between gap-4 p-5 sm:p-7">
          <p>
            <span className="block font-display text-2xl font-bold sm:text-3xl">{scene.live}</span>
            <span className="text-white/75">{scene.sub}</span>
          </p>
          <span className="flex shrink-0 items-center gap-1.5 text-sm text-white/70">
            <span className="size-2 animate-live rounded-full bg-neon" /> Live
          </span>
        </div>
      </div>
      <div>
        <h2 className="text-3xl md:text-5xl">You'll see it coming</h2>
        <ol className="mt-6">
          {SCENES.map(({ title, text }, n) => (
            <li key={title}>
              <button
                type="button"
                aria-pressed={n === step}
                onClick={() => {
                  setHeld(true);
                  setStep(n);
                }}
                className="group w-full border-t border-line py-4 text-left"
              >
                <span className={`flex items-center gap-3 font-semibold transition-colors ${n === step ? "text-navy" : "text-muted group-hover:text-navy"}`}>
                  <span className={`size-3 shrink-0 rounded-full transition-all duration-500 ${n <= step ? "bg-bulb shadow-[0_0_0_5px_rgb(255_200_90/.25)]" : "bg-line"}`} />
                  {title}
                </span>
                <span className={`grid transition-[grid-template-rows] duration-300 ${n === step ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}>
                  <span className="overflow-hidden pl-6 text-muted">
                    <span className="block pt-1">{text}</span>
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/** Nobody here gives a house number and stops. */
function Directions() {
  return (
    <div className="flex flex-col justify-between overflow-hidden rounded-3xl bg-crystal">
      <svg viewBox="0 0 520 300" className="w-full" aria-hidden="true">
        <path d="M0 236h520M150 0v300M392 0v236" stroke="#fff" strokeWidth="44" />
        <path d="M0 236h520M150 0v300M392 0v236" stroke="#dcdfe7" strokeWidth="2" strokeDasharray="12 14" />
        <path className="route" pathLength="1" d="M150 300V250Q150 236 164 236H378Q392 236 392 222V98" fill="none" stroke="#0047ab" strokeWidth="9" strokeLinecap="round" />
        <g fontFamily="var(--font-sans)" fontWeight="600" fontSize="16" fill="#0d1e3f">
          <g transform="translate(196 156)">
            <path d="M0 24h46M5 24v26M41 24v26" stroke="#56617a" strokeWidth="4" />
            <rect x="6" y="0" width="34" height="24" rx="2" fill="#56617a" />
            <path d="M13 4v16M20 4v16M27 4v16M34 4v16" stroke="#f4f4f6" strokeWidth="2" />
            <text x="58" y="12">After the</text>
            <text x="58" y="32">transformer</text>
          </g>
          <g transform="translate(424 128)">
            <path d="M0 14l6-14h68l6 14z" fill="#ff6a00" />
            <rect x="4" y="14" width="72" height="36" fill="#56617a" />
            <rect x="12" y="22" width="36" height="18" fill="#ffc85a" />
            <text x="40" y="72" textAnchor="middle">Mama Bisi</text>
          </g>
          <g transform="translate(290 40)">
            <rect x="0" y="0" width="74" height="58" rx="3" fill="#0047ab" />
            <path d="M37 0v58M0 19h74M0 38h74" stroke="#f4f4f6" strokeWidth="2.5" opacity=".7" />
            <text x="-12" y="26" textAnchor="end">The blue</text>
            <text x="-12" y="46" textAnchor="end">gate</text>
          </g>
        </g>
        <g transform="translate(392 86)">
          <circle r="17" fill="#39ff14" />
          <path d="M-7 0l5 5 9-10" fill="none" stroke="#0d1e3f" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      </svg>
      <div className="p-6 pt-3 md:p-8">
        <h2 className="text-2xl md:text-3xl">Describe it the way you'd tell a friend</h2>
        <p className="mt-2 max-w-md text-muted">"After the transformer, opposite Mama Bisi, the blue gate." The driver gets your words, and your number.</p>
      </div>
    </div>
  );
}

/** You check who it is before you open. Press the gate. */
function Gate() {
  const [open, setOpen] = useState(false);
  const leaf = "absolute bottom-0 h-[74%] w-1/2 bg-navy bg-[repeating-linear-gradient(90deg,transparent_0_26px,rgb(255_255_255/.09)_26px_30px)] transition-transform duration-700 ease-in-out";
  return (
    <div className="flex flex-col overflow-hidden rounded-3xl bg-cobalt text-white">
      <button
        type="button"
        aria-expanded={open}
        aria-label={open ? "Close the gate" : "Open the gate"}
        onClick={() => setOpen(!open)}
        className="group relative aspect-[520/300] w-full overflow-hidden bg-crystal"
      >
        <img src={polo} alt="The navy Kaigo shirt with a neon collar" width={900} height={1000} loading="lazy" className={`absolute top-3 left-1/2 w-[46%] -translate-x-1/2 transition-transform duration-500 ${open ? "" : "translate-y-3 group-hover:translate-y-1"}`} />
        <span className={`${leaf} left-0 border-t-8 border-r-2 border-t-[#2a3f70] border-r-night ${open ? "-translate-x-[92%]" : ""}`} />
        <span className={`${leaf} right-0 border-t-8 border-l-2 border-t-[#2a3f70] border-l-night ${open ? "translate-x-[92%]" : ""}`}>
          <span className="absolute top-1/3 left-3 h-9 w-2.5 rounded-full bg-solar" />
        </span>
        <span className={`absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full bg-white px-4 py-1.5 text-sm font-semibold text-navy transition ${open ? "opacity-0" : "group-hover:scale-105"}`}>
          Who is that?
        </span>
      </button>
      <div className="flex flex-1 items-start justify-between gap-4 p-6 md:p-8">
        <div>
          <h2 className="text-2xl md:text-3xl">Check the shirt before you open the gate</h2>
          <p className="mt-2 max-w-sm text-white/80">Every driver wears it, with the cap or the helmet. No shirt, no gate.</p>
        </div>
        <div className="flex shrink-0 flex-col gap-2">
          <img src={cap} alt="An orange Kaigo cap" width={900} height={600} loading="lazy" className="size-16 rounded-2xl object-cover md:size-20" />
          <img src={helmet} alt="A navy Kaigo helmet" width={900} height={673} loading="lazy" className="size-16 rounded-2xl object-cover md:size-20" />
        </div>
      </div>
    </div>
  );
}
