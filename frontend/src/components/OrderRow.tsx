import type { ReactNode } from "react";
import type { Order, OrderStatus } from "../api/client";
import { FUEL, amount } from "../lib/format";
import { House } from "./street";
import { StatusBadge } from "./ui";

export const LIGHT: Record<OrderStatus, "dark" | "coming" | "lit"> = {
  PENDING: "dark",
  PAID: "dark",
  ACCEPTED: "coming",
  IN_PROGRESS: "coming",
  DELIVERED: "lit",
  CANCELLED: "dark",
  UNDELIVERED: "dark",
};

/** One order in a list, the same for customers, drivers and admins. */
export function OrderRow({ order, detail, children }: { order: Order; detail: string; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
      <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-night">
        <House id={order.id} state={LIGHT[order.status]} className="h-12" />
      </span>
      <div className="min-w-0 flex-1 basis-48">
        <p className="font-semibold">
          {amount(order.quantity, order.unit)} of {FUEL[order.fuel_type].toLowerCase()}
          <span className="font-normal text-muted"> #{order.id}</span>
        </p>
        <p className="line-clamp-2 text-sm text-muted">{detail}</p>
      </div>
      <StatusBadge status={order.status} />
      {children}
    </div>
  );
}
