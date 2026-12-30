import { useMutation, useQuery } from "@tanstack/react-query";
import { api, type User } from "../../api/client";
import { OrderList } from "../../components/OrderList";
import { OrderRow } from "../../components/OrderRow";
import { Button, Card, Heading, Problem } from "../../components/ui";
import { naira, when } from "../../lib/format";

export function AdminOrders() {
  const users = useQuery({ queryKey: ["users"], queryFn: () => api<User[]>("/admin/users") });
  const drivers = users.data?.filter((user) => user.role === "DRIVER" && user.is_active) ?? [];
  const act = useMutation({ mutationFn: (path: string) => api(`/admin/orders/${path}`, "POST") });

  return (
    <>
      <Heading>Orders</Heading>
      <div className="mb-4 empty:hidden">
        <Problem error={act.error ?? users.error} />
      </div>
      <OrderList
        path="/admin/orders"
        empty={<Card className="text-muted">No orders yet.</Card>}
        row={(order) => (
          <Card key={order.id} className="p-4">
            <OrderRow
              order={order}
              detail={`${naira(order.total_kobo)} from ${order.customer_name}, ${when(order.scheduled_time)}, ${order.delivery_address}`}
            >
              {order.status === "PAID" && (
                <select
                  aria-label={`Driver for order ${order.id}`}
                  className="rounded-full border border-cobalt bg-white px-4 py-1.5 text-sm font-medium text-cobalt"
                  value=""
                  disabled={act.isPending}
                  onChange={(e) => act.mutate(`${order.id}/assign/${e.target.value}`)}
                >
                  <option value="" disabled>
                    {drivers.length ? "Choose a driver" : "No drivers working"}
                  </option>
                  {drivers.map((driver) => (
                    <option key={driver.id} value={driver.id}>
                      {driver.name}
                    </option>
                  ))}
                </select>
              )}
              {(order.status === "ACCEPTED" || order.status === "IN_PROGRESS") && (
                <span className="flex items-center gap-3 text-sm">
                  {order.driver_name}
                  <Button look="quiet" size="sm" disabled={act.isPending} onClick={() => act.mutate(`${order.id}/unassign`)}>
                    Take back
                  </Button>
                </span>
              )}
            </OrderRow>
          </Card>
        )}
      />
    </>
  );
}
