import { useMutation } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { api, type OrderDetail, type OrderStatus } from "../../api/client";
import { useConfig, useOrder } from "../../api/queries";
import { useOrderUpdates } from "../../api/useOrderUpdates";
import { JerryCan } from "../../components/brand";
import { TrackingMap } from "../../components/Map";
import { Button, Card, Icon, Problem, StatusBadge, Waiting } from "../../components/ui";
import { FUEL, liters, naira, when } from "../../lib/format";

/** Named as things that happened, unlike the badges, which say what is going on now. */
const JOURNEY: [OrderStatus, string][] = [
  ["PENDING", "Order placed"],
  ["PAID", "Paid"],
  ["ACCEPTED", "Driver found"],
  ["IN_PROGRESS", "On the way"],
  ["DELIVERED", "Delivered"],
];

export default function OrderPage() {
  const { id } = useParams();
  const order = useOrder(id);
  const live = useOrderUpdates(id);
  if (!order.data) return <Waiting error={order.error} retry={order.refetch} />;
  const { data } = order;
  const moving = data.status === "ACCEPTED" || data.status === "IN_PROGRESS";

  return (
    <>
      <Link to="/app" className="inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-navy">
        <Icon name="back" size={16} /> Your orders
      </Link>
      <div className="mt-4 mb-6 flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl md:text-4xl">Order #{data.id}</h1>
        <div className="flex items-center gap-3">
          {live && moving && (
            <span className="flex items-center gap-1.5 text-sm text-muted">
              <span className="size-2 animate-live rounded-full bg-neon ring-1 ring-navy/30" /> Live
            </span>
          )}
          <StatusBadge status={data.status} />
        </div>
      </div>

      <div className="grid gap-5 md:grid-cols-[1fr_20rem] md:items-start">
        <div className="space-y-5">
          {data.refund_due_kobo > 0 && (
            <p role="status" className="rounded-2xl bg-solar p-4 text-navy">
              A payment of {naira(data.refund_due_kobo)} reached us but could not be used for this order. We
              owe it back to you.
            </p>
          )}
          {data.status === "PENDING" && <Pay order={data} />}
          {moving && data.last_latitude !== null && data.last_longitude !== null && (
            <TrackingMap lat={data.last_latitude} lng={data.last_longitude} />
          )}
          <Card>
            <Journey order={data} />
          </Card>
        </div>

        <Card className="space-y-4">
          <div className="flex items-center gap-4">
            <JerryCan fuel={data.fuel_type} className="h-20 w-auto" />
            <div>
              <p className="text-2xl font-semibold tracking-tight">{naira(data.total_kobo)}</p>
              <p className="text-sm text-muted">
                {liters(data.quantity_liters)} of {FUEL[data.fuel_type].toLowerCase()} at{" "}
                {naira(data.price_per_liter_kobo)}
              </p>
            </div>
          </div>
          <p className="flex gap-2.5 text-sm">
            <Icon name="pin" className="text-cobalt" /> {data.delivery_address}
          </p>
          <p className="flex gap-2.5 text-sm">
            <Icon name="clock" className="text-cobalt" /> {when(data.scheduled_time)}
          </p>
        </Card>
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
    <Card className="border-cobalt">
      <h2 className="text-xl">Pay <span className="font-sans font-semibold">{naira(order.total_kobo)}</span> to confirm</h2>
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
  const reached = JOURNEY.findIndex(([status]) => status === order.status);
  return (
    <ol>
      {JOURNEY.map(([status, label], step) => {
        // An order can go back a step, so the newest time counts.
        const event = order.history.findLast((entry) => entry.to_status === status);
        const done = step <= reached;
        const current = step === reached;
        return (
          <li key={status} className="relative flex gap-4 pb-7 last:pb-0" aria-current={current ? "step" : undefined}>
            {step < JOURNEY.length - 1 && (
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
              {done && <Icon name="check" size={16} />}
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
