import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, naira, type Order, type User } from "../../api/client";
import { StatusBadge } from "../../components/StatusBadge";

export function AdminOrders() {
  const qc = useQueryClient();
  const orders = useQuery({ queryKey: ["admin-orders"], queryFn: () => api<Order[]>("/api/v1/admin/orders") });
  const users = useQuery({ queryKey: ["admin-users"], queryFn: () => api<User[]>("/api/v1/admin/users") });
  const drivers = users.data?.filter((u) => u.role === "DRIVER" && u.is_active) ?? [];

  const assign = useMutation({
    mutationFn: ({ orderId, driverId }: { orderId: number; driverId: number }) =>
      api(`/api/v1/admin/orders/${orderId}/assign/${driverId}`, { method: "POST" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin-orders"] }),
  });

  return (
    <div>
      <h1 className="font-display text-4xl mb-6">Orders</h1>
      <div className="space-y-3">
        {orders.data?.map((order) => (
          <div key={order.id} className="rounded-xl border border-line p-4 flex flex-wrap items-center gap-4 justify-between">
            <div>
              <p className="font-medium">#{order.id} · {naira(order.total_kobo)}</p>
              <p className="text-sm text-cream/50">{order.delivery_address}</p>
            </div>
            <StatusBadge status={order.status} />
            {order.status === "PAID" && (
              <select
                className="rounded-xl border border-line bg-panel px-2 py-1 text-sm"
                defaultValue=""
                onChange={(e) => {
                  if (e.target.value) {
                    assign.mutate({ orderId: order.id, driverId: Number(e.target.value) });
                  }
                }}
              >
                <option value="">Assign driver</option>
                {drivers.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
