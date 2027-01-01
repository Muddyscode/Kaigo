import type { FuelType, Order, OrderStatus } from "../api/client";

export const FUEL: Record<FuelType, string> = {
  PETROL_PMS: "Petrol",
  DIESEL_AGO: "Diesel",
  GAS_LPG: "Cooking gas",
};

export const STATUS: Record<OrderStatus, string> = {
  PENDING: "Waiting for payment",
  PAID: "Finding a driver",
  ACCEPTED: "Driver found",
  IN_PROGRESS: "On the way",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
  UNDELIVERED: "Not delivered",
};

export function naira(kobo: number): string {
  const whole = kobo % 100 === 0;
  return `₦${(kobo / 100).toLocaleString("en-NG", { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2 })}`;
}

export function amount(quantity: number, unit: string): string {
  return `${quantity.toLocaleString("en-NG")} ${unit}`;
}

/** "a liter" reads better than "per L". */
export const EACH: Record<string, string> = { L: "a liter", kg: "a kilo" };

export function when(iso: string): string {
  return new Date(iso).toLocaleString("en-NG", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function deliverBy(order: Order): string {
  return order.scheduled_time ? when(order.scheduled_time) : "As soon as possible";
}

/** For a line in a list, which only mentions a time when somebody chose one. */
export function dueAt(order: Order): string {
  return order.scheduled_time ? `, for ${when(order.scheduled_time)}` : "";
}

export function message(error: unknown): string {
  return error instanceof Error ? error.message : "Something went wrong. Please try again.";
}
