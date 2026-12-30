import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { api, type FuelType, type OrderStatus } from "../../api/client";
import tanker from "../../assets/tanker.webp";
import { Gauge } from "../../components/brand";
import { Card, Heading, StatusBadge, Waiting } from "../../components/ui";
import { FUEL, amount, naira, when } from "../../lib/format";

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
  if (!stats.data) return <Waiting error={stats.error} retry={stats.refetch} />;
  const { data } = stats;
  const waiting = data.orders_by_status.PAID;

  return (
    <>
      <Heading>Board</Heading>
      <img src={tanker} alt="" width={1800} height={720} className="mb-5 h-36 w-full rounded-2xl object-cover object-[50%_62%] md:h-48" />
      {waiting > 0 && (
        <Link
          to="/admin/orders"
          className="mb-5 flex animate-rise items-center justify-between rounded-2xl bg-cobalt p-5 text-white transition hover:bg-cobalt-deep"
        >
          <span className="font-display text-xl font-bold">
            {waiting} paid {waiting === 1 ? "order needs" : "orders need"} a driver
          </span>
          <span className="font-medium">Assign</span>
        </Link>
      )}

      {data.refunds_due.length > 0 && (
        <Card className="mb-5 border-solar">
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

      <dl className="mb-5 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line md:grid-cols-4">
        <Figure label="Delivered sales" value={naira(data.revenue_kobo)} />
        <Figure label="Delivered" value={data.delivered.map((sold) => amount(sold.quantity, sold.unit)).join(", ") || "Nothing yet"} />
        <Figure label="Drivers working" value={String(data.active_drivers)} />
        <Figure label="Customers" value={String(data.customers)} />
      </dl>

      <div className="grid gap-5 md:grid-cols-2">
        <Card>
          <h2 className="mb-4 text-xl">Orders</h2>
          <ul className="space-y-2.5">
            {(Object.entries(data.orders_by_status) as [OrderStatus, number][]).map(([status, count]) => (
              <li key={status} className="flex items-center justify-between">
                <StatusBadge status={status} />
                <span className="font-medium tabular-nums">{count}</span>
              </li>
            ))}
          </ul>
        </Card>
        <Card>
          <h2 className="mb-4 text-xl">In the tanks</h2>
          <div className="flex justify-around text-center">
            {data.stock.map((tank) => (
              <div key={tank.fuel_type}>
                <Gauge fuel={tank.fuel_type} level={tank.quantity / FULL_TANK} className="mx-auto h-28 w-auto sm:h-36" />
                <p className="mt-3 font-medium tabular-nums">{amount(tank.quantity, tank.unit)}</p>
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

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-white p-5">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="mt-1 text-2xl font-semibold tracking-tight tabular-nums">{value}</dd>
    </div>
  );
}
