import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../api/client";

type Stock = { fuel_type: string; quantity_liters: number };

export function AdminStock() {
  const qc = useQueryClient();
  const stock = useQuery({ queryKey: ["admin-stock"], queryFn: () => api<Stock[]>("/api/v1/admin/stock") });
  const update = useMutation({
    mutationFn: ({ fuel, qty }: { fuel: string; qty: number }) =>
      api(`/api/v1/admin/stock/${fuel}`, {
        method: "PUT",
        body: JSON.stringify({ quantity_liters: qty }),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin-stock"] }),
  });

  return (
    <div>
      <h1 className="font-display text-4xl mb-6">Stock</h1>
      <div className="grid gap-4 md:grid-cols-2">
        {stock.data?.map((s) => (
          <form
            key={s.fuel_type}
            className="rounded-2xl border border-line p-5 space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              const data = new FormData(e.currentTarget);
              update.mutate({ fuel: s.fuel_type, qty: Number(data.get("qty")) });
            }}
          >
            <p className="font-display text-xl">{s.fuel_type.replace("_", " ")}</p>
            <input
              name="qty"
              type="number"
              defaultValue={s.quantity_liters}
              className="w-full rounded-xl border border-line bg-panel px-3 py-2"
            />
            <button className="rounded-full bg-amber px-4 py-2 text-ink text-sm">Save</button>
          </form>
        ))}
      </div>
    </div>
  );
}
