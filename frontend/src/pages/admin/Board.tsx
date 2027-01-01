import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { api, type FuelType, type Order, type OrderStatus } from "../../api/client";
import { Assign } from "../../components/Assign";
import { LIGHT, OrderRow } from "../../components/OrderRow";
import { Gauge } from "../../components/brand";
import { House } from "../../components/street";
import { Card, Waiting } from "../../components/ui";
import { FUEL, STATUS, amount, deliverBy, naira, when } from "../../lib/format";

type Tank = { fuel_type: FuelType; quantity: number; unit: string };
type Stats = {
  orders_by_status: Record<OrderStatus, number>;
  delivered: Tank[];
  revenue_kobo: number;
  stock: Tank[];
  active_drivers: number;
  customers: number;
  refunds_due: { id: number; order_id: number; received_kobo: number; note: string | null; settled_at: string }[];
  recent_actions: { id: number; admin_name: string; action: string; created_at: string }[];
};

/** Only for drawing the cans. The seeded amount, or more if there is more. */
const FULL_TANK = 10_000;

export function AdminBoard() {
  const stats = useQuery({
    queryKey: ["board"],
    queryFn: () => api<Stats>("/admin/dashboard"),
    refetchInterval: 10_000,
  });
  const orders = useQuery({
    queryKey: ["orders", "street"],
    queryFn: () => api<Order[]>("/admin/orders?limit=24"),
    refetchInterval: 10_000,
  });
  if (!stats.data || !orders.data) {
    return <Waiting error={stats.error ?? orders.error} retry={() => Promise.all([stats.refetch(), orders.refetch()])} />;
  }
  const { data } = stats;
  const waiting = data.orders_by_status.PAID;
  const moving = data.orders_by_status.ACCEPTED + data.orders_by_status.IN_PROGRESS;
  const street = orders.data.filter((order) => order.status !== "CANCELLED");
  const next = orders.data.filter((order) => order.status === "PAID").reverse();

  return (
    <>
      <section className="mb-5 overflow-hidden rounded-3xl bg-night text-white">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-2 p-6 md:p-8">
          <h1 className="text-3xl md:text-5xl">
            {waiting === 0 ? "Everybody has light" : `${waiting} ${waiting === 1 ? "house needs" : "houses need"} a driver`}
          </h1>
          <p className="text-white/75">
            {moving} on the way, {data.active_drivers} {data.active_drivers === 1 ? "driver" : "drivers"} working
          </p>
        </div>
        <ul className="no-bar flex items-end gap-1 overflow-x-auto px-5" aria-label="The street tonight">
          {street.map((order) => (
            <li key={order.id} className="group w-[4.6rem] shrink-0 text-center" title={`Order #${order.id}: ${STATUS[order.status]}`}>
              <House state={LIGHT[order.status]} className="w-full origin-bottom transition-transform duration-300 group-hover:scale-110" />
            </li>
          ))}
        </ul>
        <div className="h-1.5 bg-[#26365c]" />
        <ul className="flex flex-wrap gap-x-6 gap-y-1 px-6 py-4 text-sm text-white/75">
          <li className="flex items-center gap-2"><span className="size-2.5 rounded-full border border-white/50" /> Still dark</li>
          <li className="flex items-center gap-2"><span className="size-2.5 animate-live rounded-full bg-bulb" /> Fuel on the way</li>
          <li className="flex items-center gap-2"><span className="size-2.5 rounded-full bg-bulb" /> Has light</li>
        </ul>
      </section>

      {next.length > 0 && (
        <Card className="mb-5">
          <h2 className="mb-1 text-xl">Send these first</h2>
          <ul className="divide-y divide-line">
            {next.slice(0, 4).map((order) => (
              <li key={order.id} className="py-4 last:pb-0">
                <OrderRow order={order} detail={`${order.customer_name}, ${deliverBy(order).toLowerCase()}. ${order.delivery_address}`}>
                  <Assign order={order} />
                </OrderRow>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {data.refunds_due.length > 0 && (
        <Card className="mb-5 ring-2 ring-solar">
          <h2 className="text-xl">Money to give back</h2>
          <ul className="mt-3 divide-y divide-line text-sm">
            {data.refunds_due.map((refund) => (
              <li key={refund.id} className="flex flex-wrap justify-between gap-x-4 py-2.5">
                <span>
                  <strong className="font-semibold">{naira(refund.received_kobo)}</strong> on order #{refund.order_id}
                </span>
                <span className="text-muted">
                  {refund.note}, {when(refund.settled_at)}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <div className="grid gap-5 md:grid-cols-[1fr_1.4fr]">
        <Card>
          <h2 className="text-xl">Sold</h2>
          <p className="mt-4 font-display text-4xl font-bold">{naira(data.revenue_kobo)}</p>
          <p className="text-sm text-muted">delivered and paid</p>
          <dl className="mt-5 divide-y divide-line text-sm">
            {data.delivered.map((sold) => (
              <div key={sold.fuel_type} className="flex justify-between py-2">
                <dt className="text-muted">{FUEL[sold.fuel_type]}</dt>
                <dd className="font-semibold tabular-nums">{amount(sold.quantity, sold.unit)}</dd>
              </div>
            ))}
            <div className="flex justify-between py-2">
              <dt className="text-muted">Could not be delivered</dt>
              <dd className="font-semibold tabular-nums">{data.orders_by_status.UNDELIVERED}</dd>
            </div>
            <div className="flex justify-between py-2">
              <dt className="text-muted">Customers</dt>
              <dd className="font-semibold tabular-nums">{data.customers}</dd>
            </div>
          </dl>
        </Card>
        <Card className="flex flex-col">
          <div className="flex items-baseline justify-between">
            <h2 className="text-xl">In the tanks</h2>
            <Link to="/admin/stock" className="text-sm font-medium text-cobalt underline-offset-4 hover:underline">
              Fill a tank
            </Link>
          </div>
          <div className="my-auto flex justify-around pt-5 text-center">
            {data.stock.map((tank) => (
              <div key={tank.fuel_type}>
                <Gauge fuel={tank.fuel_type} level={tank.quantity / FULL_TANK} className="mx-auto h-28 w-auto sm:h-40" />
                <p className="mt-3 font-semibold tabular-nums">{amount(tank.quantity, tank.unit)}</p>
                <p className="text-sm text-muted">{FUEL[tank.fuel_type]}</p>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {data.recent_actions.length > 0 && (
        <Card className="mt-5">
          <h2 className="mb-3 text-xl">What admins did last</h2>
          <ul className="divide-y divide-line text-sm">
            {data.recent_actions.map((entry) => (
              <li key={entry.id} className="flex flex-wrap justify-between gap-x-4 py-2">
                <span>{entry.action}</span>
                <span className="text-muted">
                  {entry.admin_name}, {when(entry.created_at)}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}
