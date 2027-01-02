import { useMutation } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { api, type OrderDetail, type OrderStatus } from "../../api/client";
import { useConfig, useOrder } from "../../api/queries";
import { useOrderUpdates } from "../../api/useOrderUpdates";
import polo from "../../assets/polo-back.webp";
import { FuelPicture } from "../../components/brand";
import { TrackingMap } from "../../components/Map";
import { Trip } from "../../components/street";
import { Button, Card, Icon, Problem, Waiting, buttonLook } from "../../components/ui";
import { FUEL, amount, deliverBy, naira, when } from "../../lib/format";

/** Named as things that happened, unlike the badges, which say what is going on now. */
const JOURNEY: [OrderStatus, string][] = [
  ["PENDING", "Order placed"],
  ["PAID", "Paid"],
  ["ACCEPTED", "Driver found"],
  ["IN_PROGRESS", "On the way"],
  ["DELIVERED", "Delivered"],
];

const NOT_DELIVERED: typeof JOURNEY = [...JOURNEY.slice(0, -1), ["UNDELIVERED", "Could not be delivered"]];

function headline(order: OrderDetail): [string, string] {
  const fuel = `${amount(order.quantity, order.unit)} of ${FUEL[order.fuel_type].toLowerCase()}`;
  switch (order.status) {
    case "PENDING":
      return ["Pay to send it out", `${fuel} is waiting at the station.`];
    case "PAID":
      return ["Finding a driver", `${fuel} is yours. Nobody else can buy it.`];
    case "ACCEPTED":
      return [`${order.driver_name} is coming`, "Loading at the station now."];
    case "IN_PROGRESS":
      return ["On the way", `${order.driver_name} has left the station.`];
    case "DELIVERED":
      return ["Up Kaigo!", `Your ${fuel} is in. ${order.fuel_type === "GAS_LPG" ? "Put the pot on." : "Everybody's fan is turning."}`];
    case "UNDELIVERED":
      return ["We couldn't deliver it", "The fuel went back to the station."];
    case "CANCELLED":
      return ["Cancelled", order.history.at(-1)?.note ?? "This order was cancelled."];
  }
}

export default function OrderPage() {
  const { id } = useParams();
  const live = useOrderUpdates(id);
  const order = useOrder(id, live);
  if (!order.data) return <Waiting error={order.error} retry={order.refetch} />;
  const { data } = order;
  const moving = data.status === "ACCEPTED" || data.status === "IN_PROGRESS";
  const located = moving && data.last_latitude !== null && data.last_longitude !== null;
  const problem = data.failed_deliveries.at(-1);
  const [title, text] = headline(data);

  return (
    <>
      <div className="mb-4 flex items-center justify-between gap-4 text-sm font-medium text-muted">
        <Link to="/app" className="inline-flex items-center gap-1.5 hover:text-navy">
          <Icon name="back" size={16} /> Your orders
        </Link>
        <span>Order #{data.id}</span>
      </div>

      <section className="mb-5 overflow-hidden rounded-3xl bg-night text-white md:grid md:grid-cols-[1.35fr_1fr] md:items-center" aria-live="polite">
        <Trip status={data.status} className="w-full" />
        <div key={data.status} className="animate-rise p-5 sm:p-7">
          {live && moving && (
            <p className="mb-2 flex items-center gap-1.5 text-sm text-white/70">
              <span className="size-2 animate-live rounded-full bg-neon" /> Live
            </p>
          )}
          <h1 className="text-3xl md:text-5xl">{title}</h1>
          <p className="mt-2 text-white/80">{text}</p>
          {data.status === "DELIVERED" && (
            <Link to={`/order?fuel=${data.fuel_type}&quantity=${data.quantity}`} className={`${buttonLook("go", "sm")} mt-5`}>
              <Icon name="again" size={16} /> Order again
            </Link>
          )}
        </div>
      </section>

      {/* A finished order has nothing on the left, so its two cards share the row. */}
      <div className="grid gap-5 md:grid-cols-[1fr_20rem] md:items-start">
        <div className="peer space-y-5 empty:hidden">
          {data.refund_due_kobo > 0 && (
            <p role="status" className="rounded-3xl bg-solar p-5 text-navy">
              {data.status === "UNDELIVERED"
                ? `We could not deliver this order. We owe you ${naira(data.refund_due_kobo)} and will return it.`
                : `A payment of ${naira(data.refund_due_kobo)} reached us but could not be used for this order. We owe it back to you.`}
            </p>
          )}
          {data.refunded_kobo > 0 && (
            <div role="status" className="flex animate-rise items-center gap-4 rounded-3xl bg-cobalt p-5 text-white">
              <Icon name="again" size={28} className="text-neon" />
              <p>
                <span className="block font-display text-xl font-bold">{naira(data.refunded_kobo)} is back with you</span>
                <span className="text-white/80">
                  {data.failed_deliveries.length > 1
                    ? "Two drivers tried and could not deliver."
                    : "The driver could not deliver, and nobody else was free to try."}
                </span>
              </p>
            </div>
          )}
          {moving && problem && (
            <p role="status" className="rounded-3xl bg-bulb/35 p-5">
              The first driver could not deliver: {problem.reason.toLowerCase()}. {data.driver_name} is bringing it now.
            </p>
          )}
          {data.status === "PENDING" && <Pay order={data} />}
          {data.status === "PAID" && <p className="rounded-3xl bg-white p-5 text-muted">You can leave this page. It changes by itself when a driver takes your order.</p>}
          {located && <TrackingMap lat={data.last_latitude!} lng={data.last_longitude!} />}
          {moving && (
            <div className="grid animate-rise grid-cols-[1fr_9rem] items-center overflow-hidden rounded-3xl bg-cobalt text-white sm:grid-cols-[1fr_13rem]">
              <p className="p-5 sm:p-7">
                <span className="block font-display text-xl font-bold sm:text-2xl">Check the shirt</span>
                <span className="mt-1 block text-white/80">{data.driver_name} is wearing this. Look before you open the gate.</span>
              </p>
              <img src={polo} alt="A navy shirt with the Kaigo Energy badge on the back" width={800} height={931} className="h-40 w-full object-cover sm:h-48" />
            </div>
          )}
        </div>

        <div className="grid gap-5 md:peer-empty:col-span-2 md:peer-empty:grid-cols-2 md:peer-empty:items-start">
        <Card className="space-y-4">
          <div className="flex items-center gap-4">
            <FuelPicture fuel={data.fuel_type} className="h-24 w-auto" />
            <div>
              <p className="font-display text-2xl font-bold">{naira(data.total_kobo)}</p>
              <p className="text-sm text-muted">
                {amount(data.quantity, data.unit)} of {FUEL[data.fuel_type].toLowerCase()} at {naira(data.unit_price_kobo)}
              </p>
            </div>
          </div>
          <p className="flex gap-2.5 text-sm">
            <Icon name="pin" className="text-cobalt" /> {data.delivery_address}
          </p>
          <p className="flex gap-2.5 text-sm">
            <Icon name="clock" className="text-cobalt" /> {deliverBy(data)}
          </p>
        </Card>
        <Card>
          <Journey order={data} />
        </Card>
        </div>
      </div>
    </>
  );
}

function Pay({ order }: { order: OrderDetail }) {
  const config = useConfig().data;
  const [params, setParams] = useSearchParams();
  const left = useSecondsLeft(order.created_at, config?.order_expiry_minutes);

  const simulate = useMutation({ mutationFn: () => api(`/payments/${order.id}/simulate`, "POST") });
  const cancel = useMutation({ mutationFn: () => api(`/orders/${order.id}/cancel`, "POST") });
  const card = useMutation({
    mutationFn: () => api<{ payment_url: string }>(`/payments/${order.id}/checkout`, "POST"),
    onSuccess: ({ payment_url }) => location.assign(payment_url),
  });
  const confirm = useMutation({ mutationFn: () => api(`/payments/${order.id}/confirm`, "POST") });

  // Paystack adds ?reference= when it sends the customer back here.
  const returned = useRef(params.has("reference"));
  const { mutate: check } = confirm;
  useEffect(() => {
    if (!returned.current) return;
    returned.current = false;
    setParams({}, { replace: true });
    check();
  }, [check, setParams]);

  const busy = simulate.isPending || cancel.isPending || card.isPending || confirm.isPending;
  return (
    <Card className="ring-2 ring-cobalt">
      <h2 className="text-2xl">{naira(order.total_kobo)}</h2>
      <p className="mt-1 text-sm text-muted">
        {confirm.isPending
          ? "Checking your payment..."
          : left === null
            ? "Your fuel is held for you."
            : left > 0
              ? `Your fuel is held for ${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}.`
              : "The time to pay has run out. This order will be cancelled."}
      </p>
      <div className="mt-5 flex flex-wrap gap-3">
        {config?.card_payments && (
          <Button busy={card.isPending || card.isSuccess} disabled={busy} onClick={() => card.mutate()}>
            Pay with card
          </Button>
        )}
        {config?.demo_mode && (
          <Button
            look={config.card_payments ? "quiet" : "primary"}
            busy={simulate.isPending}
            disabled={busy}
            onClick={() => simulate.mutate()}
          >
            Simulate payment
          </Button>
        )}
        <Button look="quiet" busy={cancel.isPending} disabled={busy} onClick={() => cancel.mutate()}>
          Cancel order
        </Button>
      </div>
      <div className="mt-4 empty:hidden">
        <Problem error={simulate.error ?? cancel.error ?? card.error ?? confirm.error} />
      </div>
    </Card>
  );
}

function useSecondsLeft(createdAt: string, minutes: number | undefined): number | null {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  if (minutes === undefined) return null;
  return Math.max(0, Math.round((Date.parse(createdAt) + minutes * 60_000 - now) / 1000));
}

/** The road ahead, with the time each step happened. */
function Journey({ order }: { order: OrderDetail }) {
  if (order.status === "CANCELLED") {
    const last = order.history.at(-1);
    return (
      <p className="flex items-center gap-3 text-muted">
        <Icon name="cross" /> {last?.note ?? "Cancelled"}, {last && when(last.created_at)}
      </p>
    );
  }
  const road = order.status === "UNDELIVERED" ? NOT_DELIVERED : JOURNEY;
  const reached = road.findIndex(([status]) => status === order.status);
  return (
    <ol>
      {road.map(([status, label], step) => {
        // An order can go back a step, so the newest time counts.
        const event = order.history.findLast((entry) => entry.to_status === status);
        const done = step <= reached;
        const current = step === reached;
        return (
          <li key={status} className="relative flex gap-4 pb-7 last:pb-0" aria-current={current ? "step" : undefined}>
            {step < road.length - 1 && (
              <span className="absolute top-7 left-3.5 h-[calc(100%-1.75rem)] w-0.5 -translate-x-1/2 bg-line">
                <span
                  className={`block w-full bg-cobalt transition-[height] duration-700 ${step < reached ? "h-full" : "h-0"}`}
                />
              </span>
            )}
            <span
              key={`${status}-${current}`}
              className={`grid size-7 shrink-0 place-items-center rounded-full transition-colors duration-500 ${
                done ? "bg-cobalt text-white" : "border-2 border-line"
              } ${current ? "animate-ping-once" : ""}`}
            >
              {done && <Icon name={status === "UNDELIVERED" ? "cross" : "check"} size={16} />}
            </span>
            <span className={done ? "" : "text-muted"}>
              <span className="block font-medium">{label}</span>
              {done && event && <span className="block text-sm text-muted">{when(event.created_at)}</span>}
              {status === "ACCEPTED" && done && order.driver_name && (
                <span className="block text-sm text-muted">{order.driver_name} has your order</span>
              )}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
