import { Link } from "react-router-dom";

export function Landing() {
  return (
    <div className="min-h-screen bg-ink px-6 py-16">
      <div className="mx-auto max-w-4xl">
        <p className="font-display text-sm tracking-[0.3em] text-amber">STAY ON GO</p>
        <h1 className="mt-4 font-display text-6xl leading-none md:text-7xl">
          Fuel at your door.
          <span className="block text-amber">Kaigo.</span>
        </h1>
        <p className="mt-6 max-w-xl text-lg text-cream/70">
          On-demand petrol and diesel delivery. Named from <em>kaizen</em> and go — continuous
          improvement, always moving. This is a portfolio-complete demo of the original startup API.
        </p>
        <div className="mt-10 flex flex-wrap gap-3">
          <Link to="/login" className="rounded-full bg-amber px-6 py-3 font-medium text-ink">
            Sign in
          </Link>
          <Link to="/register" className="rounded-full border border-line px-6 py-3">
            Create account
          </Link>
        </div>
        <dl className="mt-16 grid gap-6 md:grid-cols-3 text-sm">
          <div className="rounded-2xl border border-line p-5">
            <dt className="text-amber">Customer</dt>
            <dd className="mt-2 text-cream/70">Order PMS or AGO, pay, watch status live.</dd>
          </div>
          <div className="rounded-2xl border border-line p-5">
            <dt className="text-amber">Driver</dt>
            <dd className="mt-2 text-cream/70">Accept jobs, share a location heartbeat, deliver.</dd>
          </div>
          <div className="rounded-2xl border border-line p-5">
            <dt className="text-amber">Admin</dt>
            <dd className="mt-2 text-cream/70">Stock, assign drivers, read the board.</dd>
          </div>
        </dl>
      </div>
    </div>
  );
}
