import type { ReactNode } from "react";
import type { Order } from "../api/client";
import { FUEL, amount } from "../lib/format";
import { FuelPicture } from "./brand";
import { StatusBadge } from "./ui";

/** One order in a list, the same for customers, drivers and admins. */
export function OrderRow({ order, detail, children }: { order: Order; detail: string; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
      <FuelPicture fuel={order.fuel_type} className="h-12 w-9 object-contain" />
      <div className="min-w-0 flex-1 basis-40">
        <p className="font-medium">
          {amount(order.quantity, order.unit)} of {FUEL[order.fuel_type].toLowerCase()}
          <span className="font-normal text-muted"> #{order.id}</span>
        </p>
        <p className="truncate text-sm text-muted">{detail}</p>
      </div>
      <StatusBadge status={order.status} />
      {children}
    </div>
  );
}
