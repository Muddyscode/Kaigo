import { Link } from "react-router-dom";
import { useCatalog, useConfig } from "../api/queries";
import { homeFor, useAuth } from "../auth/AuthProvider";
import { JerryCan, Logo } from "../components/brand";
import { Icon, buttonLook } from "../components/ui";
import { naira } from "../lib/format";
import { DemoSignIn } from "./auth/DemoSignIn";

export function Landing() {
  const { user } = useAuth();
  const catalog = useCatalog();
  const config = useConfig();

  return (
    <div className="min-h-dvh bg-white">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
        <Logo />
        <Link to={user ? homeFor(user.role) : "/login"} className={buttonLook("quiet", "sm")}>
          {user ? "My account" : "Sign in"}
        </Link>
      </header>

      <main>
        <section className="mx-auto grid max-w-6xl items-center gap-10 px-5 pt-8 pb-16 md:grid-cols-[1.15fr_1fr] md:pt-14 md:pb-24">
          <div className="animate-rise">
            <h1 className="text-[min(2.6rem,9vw)] leading-[1.02] font-extrabold sm:text-6xl">
              Your one stop for{" "}
              <span className="text-cobalt">
                <span className="whitespace-nowrap">on-demand</span> energy delivery
              </span>
            </h1>
            <p className="mt-6 max-w-md text-lg text-muted">
              Out of power? Order petrol or diesel to your door, pay, and follow the driver on a map.
            </p>
            <Link to={user ? homeFor(user.role) : "/register"} className={`${buttonLook()} mt-8`}>
              {user ? "Go to my account" : "Register"}
              <Icon name="arrow" />
            </Link>
          </div>

          <div className="relative rounded-[2rem] bg-crystal px-6 pt-10 pb-6">
            <div className="flex items-end justify-center">
              <JerryCan fuel="PETROL_PMS" level={0.82} className="w-[46%] animate-rise" />
              <JerryCan fuel="DIESEL_AGO" level={0.66} className="-ml-6 w-[52%] animate-rise [animation-delay:120ms]" />
            </div>
            <dl className="mt-6 flex min-h-14 justify-around text-center">
              {catalog.data?.map((item) => (
                <div key={item.fuel_type} className="animate-rise">
                  <dt className="text-sm text-muted">{item.label}</dt>
                  <dd className="text-xl font-semibold">
                    {naira(item.price_per_liter_kobo)}
                    <span className="text-sm font-normal text-muted"> a liter</span>
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {config.data?.demo_mode && (
          <section className="bg-navy text-white">
            <div className="mx-auto grid max-w-6xl gap-8 px-5 py-14 md:grid-cols-[1fr_1.4fr] md:items-center">
              <div>
                <h2 className="text-3xl">See all three sides</h2>
                <p className="mt-3 max-w-sm text-white/70">
                  This is a demo, so no real fuel or money moves. Place an order as a customer, give it to a
                  driver as an admin, then deliver it.
                </p>
              </div>
              <DemoSignIn onDark />
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
