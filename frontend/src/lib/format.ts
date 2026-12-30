import type { FuelType, OrderStatus } from "../api/client";

export const FUEL: Record<FuelType, string> = { PETROL_PMS: "Petrol", DIESEL_AGO: "Diesel" };

export const STATUS: Record<OrderStatus, string> = {
  PENDING: "Waiting for payment",
  PAID: "Finding a driver",
  ACCEPTED: "Driver found",
  IN_PROGRESS: "On the way",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
};

export function naira(kobo: number): string {
  const whole = kobo % 100 === 0;
  return `₦${(kobo / 100).toLocaleString("en-NG", { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2 })}`;
}

export function liters(quantity: number): string {
  return `${quantity.toLocaleString("en-NG")} L`;
}

export function when(iso: string): string {
  return new Date(iso).toLocaleString("en-NG", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function message(error: unknown): string {
  return error instanceof Error ? error.message : "Something went wrong. Please try again.";
}
