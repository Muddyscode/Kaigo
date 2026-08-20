import { useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useParams } from "react-router-dom";
import { api, naira, wsUrl, type Order } from "../../api/client";
import { TrackingMap } from "../../components/Map";
import { StatusBadge } from "../../components/StatusBadge";

export function OrderDetail() {
  const { id } = useParams();
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: ["order", id],
    queryFn: () => api<Order>(`/api/v1/orders/${id}`),
  });
  const order = query.data;

  useEffect(() => {
    if (!id) return;
    const socket = new WebSocket(wsUrl(Number(id)));
    socket.onmessage = () => {
      void qc.invalidateQueries({ queryKey: ["order", id] });
    };
    return () => socket.close();
  }, [id, qc]);

  const pay = useMutation({
    mutationFn: () => api<Order>(`/api/v1/payments/${id}/simulate`, { method: "POST" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["order", id] }),
  });
  const cancel = useMutation({
    mutationFn: () => api<Order>(`/api/v1/orders/${id}/cancel`, { method: "POST" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["order", id] }),
  });

  if (!order) return <p>Loading…</p>;

  return (
    <div className="space-y-6 max-w-2xl">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-4xl">Order #{order.id}</h1>
        <StatusBadge status={order.status} />
      </div>
      <p>{order.quantity_liters} L {order.fuel_type.replace("_", " ")} · {naira(order.total_kobo)}</p>
      <p className="text-cream/70">{order.delivery_address}</p>
      {order.driver_name && <p>Driver: {order.driver_name}</p>}
      {order.last_latitude != null && order.last_longitude != null && (
        <TrackingMap lat={order.last_latitude} lng={order.last_longitude} />
      )}
      <div className="flex gap-3">
        {order.status === "PENDING" && (
          <>
            <button
              onClick={() => pay.mutate()}
              className="rounded-full bg-amber px-5 py-2 text-ink font-medium"
            >
              Simulate payment
            </button>
            <button
              onClick={() => cancel.mutate()}
              className="rounded-full border border-line px-5 py-2"
            >
              Cancel
            </button>
          </>
        )}
      </div>
      {pay.error && <p className="text-red-300 text-sm">{(pay.error as Error).message}</p>}
    </div>
  );
}
