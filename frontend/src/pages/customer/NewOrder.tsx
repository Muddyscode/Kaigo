import { FormEvent, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { api, naira, type CatalogItem } from "../../api/client";

export function NewOrder() {
  const navigate = useNavigate();
  const catalog = useQuery({ queryKey: ["catalog"], queryFn: () => api<CatalogItem[]>("/api/v1/catalog") });
  const [fuel, setFuel] = useState<"PETROL_PMS" | "DIESEL_AGO">("PETROL_PMS");
  const [qty, setQty] = useState("40");
  const [address, setAddress] = useState("");
  const [when, setWhen] = useState("");
  const [error, setError] = useState("");
  const selected = catalog.data?.find((c) => c.fuel_type === fuel);
  const total = selected ? Math.round(Number(qty || 0) * selected.price_per_liter_kobo) : 0;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    try {
      const order = await api<{ id: number }>("/api/v1/orders", {
        method: "POST",
        body: JSON.stringify({
          fuel_type: fuel,
          quantity_liters: Number(qty),
          delivery_address: address,
          scheduled_time: new Date(when).toISOString(),
        }),
      });
      navigate(`/app/orders/${order.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not place order");
    }
  }

  return (
    <form onSubmit={onSubmit} className="max-w-lg space-y-4">
      <h1 className="font-display text-4xl">New order</h1>
      <label className="block text-sm">
        Fuel
        <select
          value={fuel}
          onChange={(e) => setFuel(e.target.value as typeof fuel)}
          className="mt-1 w-full rounded-xl border border-line bg-panel px-3 py-2"
        >
          <option value="PETROL_PMS">Petrol (PMS)</option>
          <option value="DIESEL_AGO">Diesel (AGO)</option>
        </select>
      </label>
      <label className="block text-sm">
        Liters
        <input
          type="number"
          min={1}
          value={qty}
          onChange={(e) => setQty(e.target.value)}
          className="mt-1 w-full rounded-xl border border-line bg-panel px-3 py-2"
        />
      </label>
      <label className="block text-sm">
        Delivery address
        <textarea
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          className="mt-1 w-full rounded-xl border border-line bg-panel px-3 py-2"
          rows={3}
        />
      </label>
      <label className="block text-sm">
        Scheduled time
        <input
          type="datetime-local"
          value={when}
          onChange={(e) => setWhen(e.target.value)}
          className="mt-1 w-full rounded-xl border border-line bg-panel px-3 py-2"
        />
      </label>
      <p className="text-cream/70">Estimated total: <strong className="text-amber">{naira(total)}</strong></p>
      {error && <p className="text-red-300 text-sm">{error}</p>}
      <button className="rounded-full bg-amber px-6 py-3 font-medium text-ink">Place order</button>
    </form>
  );
}
