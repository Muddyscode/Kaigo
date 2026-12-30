import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { api, type FuelType } from "../../api/client";
import { JerryCan } from "../../components/brand";
import { Button, Card, Field, Heading, Problem, Waiting } from "../../components/ui";
import { FUEL, liters } from "../../lib/format";
import { submit } from "../auth/AuthPage";

type Tank = { fuel_type: FuelType; quantity_liters: number };

export function AdminStock() {
  const stock = useQuery({ queryKey: ["stock"], queryFn: () => api<Tank[]>("/admin/stock") });
  if (!stock.data) return <Waiting error={stock.error} retry={stock.refetch} />;
  return (
    <>
      <Heading>Stock</Heading>
      <div className="grid gap-5 md:grid-cols-2">
        {stock.data.map((tank) => (
          <TankCard key={tank.fuel_type} tank={tank} />
        ))}
      </div>
    </>
  );
}

function TankCard({ tank }: { tank: Tank }) {
  const [quantity, setQuantity] = useState("");
  const save = useMutation({
    mutationFn: () => api(`/admin/stock/${tank.fuel_type}`, "PUT", { quantity_liters: Number(quantity) }),
    onSuccess: () => setQuantity(""),
  });
  return (
    <Card className="flex gap-6">
      <JerryCan fuel={tank.fuel_type} level={tank.quantity_liters / 10_000} className="h-36 w-auto" />
      <form onSubmit={submit(save.mutate)} className="flex-1 space-y-3">
        <div>
          <h2 className="text-xl">{FUEL[tank.fuel_type]}</h2>
          <p className="text-muted tabular-nums">{liters(tank.quantity_liters)} not yet ordered</p>
        </div>
        <Field label="Set to" type="number" min={0} step="0.01" required placeholder="Liters" value={quantity} onValue={setQuantity} />
        <Problem error={save.error} />
        <Button type="submit" size="sm" busy={save.isPending}>
          Save
        </Button>
      </form>
    </Card>
  );
}
