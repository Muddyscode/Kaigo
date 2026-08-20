import { useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useParams } from "react-router-dom";
import { api, type Order } from "../../api/client";
import { StatusBadge } from "../../components/StatusBadge";

export function JobDetail() {
  const { id } = useParams();
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: ["driver-job", id],
    queryFn: () => api<Order>(`/api/v1/orders/${id}`),
  });
  const order = query.data;

  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: ["driver-job", id] });
    void qc.invalidateQueries({ queryKey: ["driver-orders"] });
  };
  const accept = useMutation({
    mutationFn: () => api<Order>(`/api/v1/drivers/orders/${id}/accept`, { method: "POST" }),
    onSuccess: invalidate,
  });
  const reject = useMutation({
    mutationFn: () => api<Order>(`/api/v1/drivers/orders/${id}/reject`, { method: "POST" }),
    onSuccess: invalidate,
  });
  const deliver = useMutation({
    mutationFn: () => api<Order>(`/api/v1/drivers/orders/${id}/deliver`, { method: "POST" }),
    onSuccess: invalidate,
  });

  useEffect(() => {
    if (!order || (order.status !== "ACCEPTED" && order.status !== "IN_PROGRESS")) return;
    const timer = window.setInterval(() => {
      const lat = 6.4281 + Math.random() * 0.01;
      const lng = 3.4219 + Math.random() * 0.01;
      void api(`/api/v1/drivers/orders/${id}/location`, {
        method: "POST",
        body: JSON.stringify({ latitude: lat, longitude: lng }),
      });
    }, 8000);
    return () => window.clearInterval(timer);
  }, [order, id]);

  if (!order) return <p>Loading…</p>;

  return (
    <div className="space-y-4 max-w-xl">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-4xl">Job #{order.id}</h1>
        <StatusBadge status={order.status} />
      </div>
      <p>{order.delivery_address}</p>
      <p className="text-cream/70">{order.quantity_liters} L · {order.fuel_type.replace("_", " ")}</p>
      <div className="flex flex-wrap gap-3">
        {order.status === "ACCEPTED" && (
          <>
            <button onClick={() => accept.mutate()} className="rounded-full bg-amber px-5 py-2 text-ink">
              Start delivery
            </button>
            <button onClick={() => reject.mutate()} className="rounded-full border border-line px-5 py-2">
              Reject
            </button>
          </>
        )}
        {order.status === "IN_PROGRESS" && (
          <button onClick={() => deliver.mutate()} className="rounded-full bg-go px-5 py-2">
            Mark delivered
          </button>
        )}
      </div>
    </div>
  );
}
