export type Role = "ADMIN" | "USER" | "DRIVER";
export type FuelType = "PETROL_PMS" | "DIESEL_AGO" | "GAS_LPG";
export type OrderStatus =
  | "PENDING"
  | "PAID"
  | "ACCEPTED"
  | "IN_PROGRESS"
  | "DELIVERED"
  | "CANCELLED"
  | "UNDELIVERED";

export type User = {
  id: number;
  name: string;
  email: string;
  pending_email: string | null;
  role: Role;
  phone: string | null;
  is_active: boolean;
};

export type Order = {
  id: number;
  status: OrderStatus;
  fuel_type: FuelType;
  quantity: number;
  unit: string;
  unit_price_kobo: number;
  total_kobo: number;
  delivery_address: string;
  /** Null means as soon as possible. */
  scheduled_time: string | null;
  delivered_at: string | null;
  created_at: string;
  driver_id: number | null;
  driver_name: string | null;
  customer_name: string | null;
  customer_phone: string | null;
  last_latitude: number | null;
  last_longitude: number | null;
};

export type OrderDetail = Order & {
  history: { to_status: OrderStatus; note: string | null; created_at: string }[];
  failed_deliveries: { reason: string; created_at: string }[];
  refund_due_kobo: number;
  refunded_kobo: number;
};

export type CatalogItem = {
  fuel_type: FuelType;
  label: string;
  unit: string;
  unit_price_kobo: number;
  quantity_available: number;
};

export type Config = {
  demo_mode: boolean;
  card_payments: boolean;
  order_expiry_minutes: number;
  demo_password: string | null;
};

const TOKEN = "kaigo_token";
export const session = {
  token: () => localStorage.getItem(TOKEN),
  save: (token: string) => localStorage.setItem(TOKEN, token),
  clear: () => localStorage.removeItem(TOKEN),
  /** Set by AuthProvider. Runs when the server says the login is no longer valid. */
  onExpired: () => {},
};

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

type FieldProblem = { loc?: (string | number)[]; msg?: string };

/** The API sends a sentence, or a list of field problems when the input has the wrong shape. */
function readable(body: unknown): string {
  const detail = (body as { detail?: unknown; error?: unknown } | null)?.detail;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    return (detail as FieldProblem[])
      .map(({ loc, msg }) => {
        const field = String(loc?.at(-1) ?? "").replaceAll("_", " ");
        return `${field.charAt(0).toUpperCase()}${field.slice(1)}: ${msg?.replace("Value error, ", "")}`;
      })
      .join(". ");
  }
  return "Something went wrong. Please try again.";
}

export async function api<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const token = session.token();
  let response: Response;
  try {
    response = await fetch(`/api/v1${path}`, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError("Can't reach Kaigo. Check your connection.", 0);
  }
  if (response.status === 204) return undefined as T;
  if (response.ok) return response.json();
  if (response.status === 401 && token) session.onExpired();
  if (response.status === 429) {
    throw new ApiError("Too many tries. Wait a minute, then try again.", 429);
  }
  throw new ApiError(readable(await response.json().catch(() => null)), response.status);
}
