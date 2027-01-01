import { useMutation, useQuery } from "@tanstack/react-query";
import { api, type Order, type User } from "../api/client";
import { Button, Problem } from "./ui";

/** Give a paid order to a driver, or take it back. */
export function Assign({ order }: { order: Order }) {
  const users = useQuery({ queryKey: ["users"], queryFn: () => api<User[]>("/admin/users") });
  const drivers = users.data?.filter((user) => user.role === "DRIVER" && user.is_active) ?? [];
  const act = useMutation({ mutationFn: (path: string) => api(`/admin/orders/${order.id}/${path}`, "POST") });

  return (
    <>
      {order.status === "PAID" && (
        <select
          aria-label={`Driver for order ${order.id}`}
          className="rounded-full border-r-12 border-transparent bg-cobalt py-2 pr-2 pl-4 text-sm font-medium text-white transition hover:bg-cobalt-deep"
          value=""
          disabled={act.isPending}
          onChange={(e) => act.mutate(`assign/${e.target.value}`)}
        >
          <option value="" disabled>
            {drivers.length ? "Choose a driver" : "No drivers working"}
          </option>
          {drivers.map((driver) => (
            <option key={driver.id} value={driver.id} className="bg-white text-navy">
              {driver.name}
            </option>
          ))}
        </select>
      )}
      {(order.status === "ACCEPTED" || order.status === "IN_PROGRESS") && (
        <span className="flex items-center gap-3 text-sm">
          {order.driver_name}
          <Button look="quiet" size="sm" disabled={act.isPending} onClick={() => act.mutate("unassign")}>
            Take back
          </Button>
        </span>
      )}
      <div className="w-full empty:hidden">
        <Problem error={act.error ?? users.error} />
      </div>
    </>
  );
}
