import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { api, type Order } from "../../api/client";
import { StatusBadge } from "../../components/StatusBadge";

export function DriverInbox() {
  const orders = useQuery({
    queryKey: ["driver-orders"],
    queryFn: () => api<Order[]>("/api/v1/drivers/orders"),
  });

  return (
    <div>
      <p className="text-amber text-sm tracking-widest">DRIVER</p>
      <h1 className="font-display text-4xl mb-6">Assigned jobs</h1>
      <div className="space-y-2">
        {orders.data?.length === 0 && <p className="text-cream/50">No jobs yet. Hang tight.</p>}
        {orders.data?.map((order) => (
          <Link
            key={order.id}
            to={`/driver/jobs/${order.id}`}
            className="flex items-center justify-between rounded-xl border border-line px-4 py-3 hover:border-amber"
          >
            <div>
              <p className="font-medium">#{order.id} · {order.delivery_address}</p>
              <p className="text-sm text-cream/50">{order.quantity_liters} L {order.fuel_type.replace("_", " ")}</p>
            </div>
            <StatusBadge status={order.status} />
          </Link>
        ))}
      </div>
    </div>
  );
}
