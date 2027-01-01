import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { useCatalog, useConfig } from "../api/queries";
import cap from "../assets/cap.webp";
import container from "../assets/container.webp";
import helmet from "../assets/helmet.webp";
import phone from "../assets/phone.webp";
import polo from "../assets/polo-front.webp";
import tanker from "../assets/tanker.webp";
import truck from "../assets/truck-night.webp";
import { homeFor, useAuth } from "../auth/AuthProvider";
import { FuelPicture, Logo } from "../components/brand";
import { Icon, buttonLook } from "../components/ui";
import { EACH, naira } from "../lib/format";
import { DemoSignIn } from "./auth/DemoSignIn";

const STEPS = [
  { icon: "bolt", title: "Say what and where", text: "Pick a fuel, how much, and your address. Now, or at a time you choose." },
  { icon: "card", title: "Pay once", text: "Your fuel is set aside while you pay. If we can't deliver it, you get your money back." },
  { icon: "pin", title: "Watch it come", text: "See the driver move on the map, all the way to your gate." },
] as const;

export function Landing() {
  const { user } = useAuth();
  const catalog = useCatalog();
  const demo = useConfig().data?.demo_mode;
  const mine = user ? homeFor(user.role) : null;

  return (
    <div className="min-h-dvh overflow-x-clip bg-white">
      {/* These two blues are the top and bottom edge of the truck picture, so it has no visible border. */}
      <div className="bg-[#010727] text-white">
        <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
          <Logo className="text-white" />
          <Link to={mine ?? "/login"} className="rounded-full border border-white/30 px-4 py-1.5 text-sm font-medium transition hover:border-white">
            {mine ? "My account" : "Sign in"}
          </Link>
        </header>

        <section className="mx-auto max-w-6xl px-5 pt-10 text-center md:pt-16">
          <div className="animate-rise">
            <h1 className="mx-auto max-w-4xl text-[min(2.9rem,11vw)] leading-[0.98] font-extrabold sm:text-6xl md:text-7xl">
              <span className="text-neon">Never</span> run out of power again
            </h1>
            <p className="mx-auto mt-5 max-w-md text-lg text-white/75">
              Petrol, diesel and cooking gas, brought to your gate. Order, pay, and follow the driver.
            </p>
            <Link to={user?.role === "USER" || !mine ? "/order" : mine} className={`${buttonLook("go")} mt-7`}>
              {user?.role === "USER" || !mine ? "Order now" : "Go to my account"}
              <Icon name="arrow" />
            </Link>
          </div>
        </section>
        <div className="mx-auto max-w-[1800px] overflow-hidden bg-linear-to-b from-[#010727] to-[#061439]">
          <div className="animate-arrive">
            <img
              src={truck}
              alt="A Kaigo delivery truck, its cab covered in the Kaigo pattern"
              width={1800}
              height={783}
              fetchPriority="high"
              className="mx-auto w-[135%] max-w-none animate-idle max-sm:-ml-[22%] sm:w-full"
            />
          </div>
        </div>
      </div>

      <main>
        {demo && (
          <section className="bg-[#061439] text-white">
            <div className="mx-auto grid max-w-6xl gap-6 px-5 pt-4 pb-14 md:grid-cols-[1fr_1.7fr] md:items-center">
              <div>
                <h2 className="text-2xl md:text-3xl">Look around with one press</h2>
                <p className="mt-2 max-w-sm text-white/70">
                  This is a demo, so no real fuel or money moves. Switch sides at any time from the bar on top.
                </p>
              </div>
              <DemoSignIn onDark />
            </div>
          </section>
        )}

        <section className="bg-crystal">
          <div className="mx-auto max-w-6xl px-5 py-16 md:py-24">
            <h2 className="text-3xl md:text-5xl">What are you out of?</h2>
            <div className="mt-8 grid gap-4 sm:grid-cols-3">
              {catalog.data?.map((item) => (
                <Link
                  key={item.fuel_type}
                  to={`/order?fuel=${item.fuel_type}`}
                  className="group settle flex items-center gap-5 rounded-3xl bg-white p-6 transition-shadow hover:shadow-xl hover:shadow-navy/10 sm:block"
                >
                  <FuelPicture
                    fuel={item.fuel_type}
                    className="h-36 w-auto origin-bottom drop-shadow-[0_18px_14px_rgb(13_30_63/0.22)] transition duration-300 group-hover:-translate-y-1.5 group-hover:-rotate-3 sm:mx-auto sm:h-64"
                  />
                  <div className="flex-1 sm:mt-7 sm:flex sm:items-end sm:justify-between">
                    <div>
                      <h3 className="font-display text-xl font-bold md:text-2xl">{item.label}</h3>
                      <p className="text-muted">
                        <span className="font-semibold text-navy">{naira(item.unit_price_kobo)}</span> {EACH[item.unit]}
                      </p>
                    </div>
                    <span className="mt-3 inline-grid size-10 place-items-center rounded-full bg-cobalt text-white transition group-hover:bg-neon group-hover:text-navy sm:mt-0">
                      <Icon name="arrow" />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>

        <section className="mx-auto grid max-w-6xl items-center gap-10 px-5 py-16 md:grid-cols-2 md:py-24">
          <img src={phone} alt="The Kaigo app on a phone" width={900} height={574} loading="lazy" className="settle w-full" />
          <div>
            <h2 className="text-3xl md:text-5xl">
              Why rush? <span className="text-cobalt">Kaigo delivers</span>
            </h2>
            <ol className="mt-8 space-y-6">
              {STEPS.map(({ icon, title, text }) => (
                <li key={title} className="flex gap-4">
                  <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-cobalt text-white">
                    <Icon name={icon} />
                  </span>
                  <div>
                    <h3 className="text-lg font-semibold">{title}</h3>
                    <p className="max-w-sm text-muted">{text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 pb-16 md:pb-24">
          <h2 className="text-3xl md:text-5xl">You'll know it's us</h2>
          <p className="mt-3 max-w-md text-lg text-muted">Look for the shirt, the cap or the helmet before you open the gate.</p>
          <div className="mt-8 grid grid-cols-2 gap-3 md:grid-cols-[1.1fr_1fr] md:grid-rows-2 md:gap-4">
            <Picture src={polo} alt="A navy Kaigo polo shirt with blue sleeves and a green collar" className="col-span-2 h-96 md:col-span-1 md:row-span-2 md:h-full md:max-h-[40rem]" />
            <Picture src={cap} alt="An orange Kaigo cap with a navy brim" className="h-44 md:h-78" />
            <Picture src={helmet} alt="A navy Kaigo safety helmet" className="h-44 md:h-78" />
          </div>
        </section>

        <section className="relative">
          <img src={tanker} alt="A Kaigo tanker at the roadside" width={1800} height={720} loading="lazy" className="h-[26rem] w-full object-cover object-[42%_50%] md:h-[38rem]" />
          <h2 className="absolute inset-x-0 top-0 bg-linear-to-b from-navy/75 to-transparent px-5 pt-10 pb-24 text-center text-3xl text-white md:text-5xl">
            From our tank to yours
          </h2>
        </section>

        <section className="bg-[#ff7a00]">
          <div className="flex flex-col md:flex-row-reverse md:items-center md:justify-end md:gap-12">
            <div className="px-5 pt-14 md:py-20">
              <h2 className="text-3xl md:text-5xl">Running a site?</h2>
              <p className="mt-4 max-w-sm text-lg">
                One order can be anything from a single liter to 50,000, for as long as the tank holds it.
              </p>
              <Link to="/order?fuel=DIESEL_AGO&quantity=1000" className="mt-7 inline-flex items-center gap-2 rounded-full bg-navy px-6 py-3 font-medium text-white transition hover:bg-black active:scale-[0.97]">
                Order in bulk <Icon name="arrow" />
              </Link>
            </div>
            {/* Its left edge is cut in the picture, so it always hangs in from the side of the screen. */}
            <img src={container} alt="A Kaigo container hanging from a crane" width={1000} height={1000} loading="lazy" className="aspect-square w-full mask-r-from-94% md:w-[min(52vw,44rem)]" />
          </div>
        </section>
      </main>

      <footer className="bg-navy text-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-end justify-between gap-8 px-5 py-12">
          <div>
            <Logo className="text-white" />
            <p className="mt-5 max-w-sm text-sm text-white/70">
              Kaizen, getting a little better every day, and on the go. That is where the name comes from.
            </p>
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

function Picture({ src, alt, className }: { src: string; alt: string; className: string }): ReactNode {
  return (
    <div className={`group overflow-hidden rounded-3xl bg-crystal ${className}`}>
      <img src={src} alt={alt} loading="lazy" className="size-full object-cover transition duration-500 group-hover:scale-105" />
    </div>
  );
}
