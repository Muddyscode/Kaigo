import { useQuery } from "@tanstack/react-query";
import { api, naira } from "../../api/client";

type Stats = {
  orders_by_status: Record<string, number>;
  liters_delivered: number;
  revenue_kobo: number;
  stock: { fuel_type: string; quantity_liters: number }[];
  active_drivers: number;
  customers: number;
};

export function AdminHome() {
  const stats = useQuery({ queryKey: ["admin-dash"], queryFn: () => api<Stats>("/api/v1/admin/dashboard") });
  const data = stats.data;
  if (!data) return <p>Loading…</p>;

  return (
    <div className="space-y-8">
      <div>
        <p className="text-amber text-sm tracking-widest">ADMIN</p>
        <h1 className="font-display text-4xl">Board</h1>
      </div>
      <div className="grid gap-4 md:grid-cols-4">
        <Card label="Revenue" value={naira(data.revenue_kobo)} />
        <Card label="Liters delivered" value={data.liters_delivered.toLocaleString()} />
        <Card label="Customers" value={String(data.customers)} />
        <Card label="Active drivers" value={String(data.active_drivers)} />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-line p-5">
          <h2 className="font-display text-xl mb-3">Orders</h2>
          {Object.entries(data.orders_by_status).map(([k, v]) => (
            <p key={k} className="flex justify-between text-sm py-1">
              <span className="text-cream/60">{k}</span>
              <span>{v}</span>
            </p>
          ))}
        </div>
        <div className="rounded-2xl border border-line p-5">
          <h2 className="font-display text-xl mb-3">Stock</h2>
          {data.stock.map((s) => (
            <p key={s.fuel_type} className="flex justify-between text-sm py-1">
              <span className="text-cream/60">{s.fuel_type.replace("_", " ")}</span>
              <span>{s.quantity_liters.toLocaleString()} L</span>
            </p>
          ))}
        </div>
      </div>
    </div>
  );
}

function Card({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-line p-5">
      <p className="text-cream/50 text-sm">{label}</p>
      <p className="font-display text-3xl mt-1">{value}</p>
    </div>
  );
}
