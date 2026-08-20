const API = "";

export type Role = "ADMIN" | "USER" | "DRIVER";

export type User = {
  id: number;
  name: string;
  email: string;
  role: Role;
  phone: string | null;
  is_verified: boolean;
  is_active: boolean;
};

export type Order = {
  id: number;
  user_id: number;
  driver_id: number | null;
  driver_name: string | null;
  fuel_type: "PETROL_PMS" | "DIESEL_AGO";
  quantity_liters: number;
  price_per_liter_kobo: number;
  total_kobo: number;
  status: "PENDING" | "PAID" | "ACCEPTED" | "IN_PROGRESS" | "DELIVERED" | "CANCELLED";
  scheduled_time: string;
  delivered_at: string | null;
  delivery_address: string;
  created_at: string;
  last_latitude: number | null;
  last_longitude: number | null;
};

export type CatalogItem = {
  fuel_type: "PETROL_PMS" | "DIESEL_AGO";
  label: string;
  price_per_liter_kobo: number;
  quantity_available_liters: number;
};

function token(): string | null {
  return localStorage.getItem("kaigo_token");
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set("Content-Type", "application/json");
  const t = token();
  if (t) headers.set("Authorization", `Bearer ${t}`);
  const response = await fetch(`${API}${path}`, { ...init, headers });
  if (!response.ok) {
    let detail = response.statusText;
    try {
      const body = await response.json();
      detail = body.detail ?? JSON.stringify(body);
    } catch {
      /* ignore */
    }
    throw new Error(typeof detail === "string" ? detail : JSON.stringify(detail));
  }
  if (response.status === 204) return undefined as T;
  return response.json();
}

export function naira(kobo: number): string {
  return `₦${(kobo / 100).toLocaleString("en-NG", { maximumFractionDigits: 0 })}`;
}

export function wsUrl(orderId: number): string {
  const proto = location.protocol === "https:" ? "wss" : "ws";
  const t = token() ?? "";
  return `${proto}://${location.host}/api/v1/ws/orders/${orderId}?token=${encodeURIComponent(t)}`;
}
