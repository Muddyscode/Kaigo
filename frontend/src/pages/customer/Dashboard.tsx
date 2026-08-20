import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { api, naira, type CatalogItem, type Order } from "../../api/client";
import { StatusBadge } from "../../components/StatusBadge";

export function CustomerHome() {
  const catalog = useQuery({ queryKey: ["catalog"], queryFn: () => api<CatalogItem[]>("/api/v1/catalog") });
  const orders = useQuery({ queryKey: ["orders"], queryFn: () => api<Order[]>("/api/v1/orders") });

  return (
    <div className="space-y-8">
      <div className="flex items-end justify-between">
        <div>
          <p className="text-amber text-sm tracking-widest">CUSTOMER</p>
          <h1 className="font-display text-4xl">Your fuel, en route.</h1>
        </div>
        <Link to="/app/new" className="rounded-full bg-amber px-5 py-2 text-ink font-medium">
          New order
        </Link>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {catalog.data?.map((item) => (
          <div key={item.fuel_type} className="rounded-2xl border border-line p-5">
            <p className="text-cream/60 text-sm">{item.label}</p>
            <p className="mt-2 font-display text-3xl">{naira(item.price_per_liter_kobo)}<span className="text-base text-cream/50"> / L</span></p>
            <p className="mt-1 text-sm text-cream/50">{item.quantity_available_liters.toLocaleString()} L in stock</p>
          </div>
        ))}
      </div>
      <section>
        <h2 className="font-display text-2xl mb-3">Orders</h2>
        <div className="space-y-2">
          {orders.data?.length === 0 && <p className="text-cream/50">No orders yet.</p>}
          {orders.data?.map((order) => (
            <Link
              key={order.id}
              to={`/app/orders/${order.id}`}
              className="flex items-center justify-between rounded-xl border border-line px-4 py-3 hover:border-amber"
            >
              <div>
                <p className="font-medium">#{order.id} · {order.fuel_type.replace("_", " ")}</p>
                <p className="text-sm text-cream/50">{order.quantity_liters} L · {naira(order.total_kobo)}</p>
              </div>
              <StatusBadge status={order.status} />
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
