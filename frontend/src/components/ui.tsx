import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from "react";
import type { OrderStatus } from "../api/client";
import { STATUS, message } from "../lib/format";

const PATHS = {
  arrow: "M5 12h14M13 6l6 6-6 6",
  back: "M19 12H5M11 18l-6-6 6-6",
  check: "M5 12.5l4.5 4.5L19 7.5",
  clock: "M12 7v5l3 2M21 12a9 9 0 11-18 0 9 9 0 0118 0z",
  pin: "M12 21s7-6.2 7-11.5a7 7 0 10-14 0C5 14.8 12 21 12 21zM12 12a2.5 2.5 0 100-5 2.5 2.5 0 000 5z",
  phone:
    "M6.5 3.5h3l1.5 4-2 1.5a11 11 0 006 6l1.5-2 4 1.5v3a2 2 0 01-2.2 2A17 17 0 014.5 5.7a2 2 0 012-2.2z",
  signal: "M12 20h.01M8.5 16.5a5 5 0 017 0M5 13a10 10 0 0114 0",
  bolt: "M13 3L5 13.5h6L10 21l8-10.5h-6L13 3z",
  gas: "M7 9.5C7 7.5 9 7 12 7s5 .5 5 2.5v8c0 2-2 2.5-5 2.5s-5-.5-5-2.5v-8zM9.5 7V4.5h5V7M12 7V5",
  card: "M3.5 7.5a2 2 0 012-2h13a2 2 0 012 2v9a2 2 0 01-2 2h-13a2 2 0 01-2-2v-9zM3.5 10h17M7 15h3",
  again: "M4 12a8 8 0 0114-5.3L20 9M20 4v5h-5M20 12a8 8 0 01-14 5.3L4 15M4 20v-5h5",
  cross: "M6 6l12 12M18 6L6 18",
  list: "M5 6h14M5 12h14M5 18h9",
  person: "M12 12a4 4 0 100-8 4 4 0 000 8zM4.5 20.5c.6-4 3.6-6 7.5-6s6.9 2 7.5 6",
  people: "M9 11.5a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM2.5 19.5c.5-3.4 3-5 6.5-5s6 1.6 6.5 5M16 11.3a3.3 3.3 0 000-6.4M18.5 14.8c1.8.7 2.8 2.300 3 4.700",
  street: "M3.5 20.500v-9L9 7l5.500 4.500v9M14.500 20.500V8l6-1v13.500M2 20.500h20M7.500 20.500v-5h3v5",
  tank: "M5 6.500c0-1.700 3-2.500 7-2.500s7 .8 7 2.500-3 2.500-7 2.500-7-.8-7-2.500zM5 6.500v11c0 1.700 3 2.500 7 2.500s7-.8 7-2.500v-11M5 12c0 1.700 3 2.500 7 2.500s7-.8 7-2.500",
  truck: "M2.500 6.500h11v10h-11zM13.500 10h4l3.500 3.500v3h-7.500M7 19a2 2 0 100-4 2 2 0 000 4zM17.500 19a2 2 0 100-4 2 2 0 000 4z",
  out: "M14 4.500h4a1.500 1.500 0 011.500 1.500v12a1.500 1.500 0 01-1.500 1.500h-4M10 8l-4 4 4 4M6 12h9",
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 20, className = "" }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      className={`shrink-0 ${className}`}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={PATHS[name]} />
    </svg>
  );
}

const LOOKS = {
  primary: "bg-cobalt text-white hover:bg-cobalt-deep",
  go: "bg-neon text-navy hover:brightness-95",
  quiet: "border border-line bg-white text-navy hover:border-navy",
  danger: "border border-danger/30 bg-white text-danger hover:border-danger",
};

export function buttonLook(look: keyof typeof LOOKS = "primary", size: "sm" | "md" = "md") {
  const padding = size === "sm" ? "px-4 py-1.5 text-sm" : "px-6 py-3";
  return `inline-flex items-center justify-center gap-2 rounded-full font-medium transition active:scale-[0.97] disabled:opacity-50 disabled:active:scale-100 ${padding} ${LOOKS[look]}`;
}

export function Button({
  look,
  size,
  busy = false,
  className = "",
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  look?: keyof typeof LOOKS;
  size?: "sm" | "md";
  busy?: boolean;
}) {
  return (
    <button
      type="button"
      {...rest}
      disabled={busy || rest.disabled}
      aria-busy={busy}
      className={`${buttonLook(look, size)} ${className}`}
    >
      {children}
      {busy && (
        <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
      )}
    </button>
  );
}

export function Field({
  label,
  hint,
  onValue,
  ...rest
}: InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  hint?: string;
  onValue: (value: string) => void;
}) {
  return (
    <label className="block text-sm font-medium">
      {label}
      <input {...rest} onChange={(e) => onValue(e.target.value)} className="field font-normal" />
      {hint && <span className="mt-1.5 block font-normal text-muted">{hint}</span>}
    </label>
  );
}

export function Card({ className = "", children }: { className?: string; children: ReactNode }) {
  return <div className={`rounded-3xl bg-white p-5 shadow-[0_1px_2px_rgb(13_30_63/.06),0_8px_24px_-16px_rgb(13_30_63/.25)] ${className}`}>{children}</div>;
}

export function Problem({ error }: { error: unknown }) {
  if (!error) return null;
  return (
    <p role="alert" className="animate-rise rounded-xl bg-danger/8 px-4 py-3 text-sm text-danger">
      {message(error)}
    </p>
  );
}

/** For a page whose data is not here yet, or never came. */
export function Waiting({ error, retry }: { error: unknown; retry: () => void }) {
  if (!error) return <div className="h-40 animate-pulse rounded-2xl bg-line/60" role="status" aria-label="Loading" />;
  return (
    <div className="space-y-4">
      <Problem error={error} />
      <Button look="quiet" size="sm" onClick={retry}>
        Try again
      </Button>
    </div>
  );
}

const BADGE: Record<OrderStatus, string> = {
  PENDING: "bg-solar text-navy",
  PAID: "bg-cobalt/12 text-cobalt",
  ACCEPTED: "bg-cobalt text-white",
  IN_PROGRESS: "bg-neon text-navy",
  DELIVERED: "bg-navy text-white",
  CANCELLED: "bg-line text-muted",
  UNDELIVERED: "bg-danger/12 text-danger",
};

export function StatusBadge({ status }: { status: OrderStatus }) {
  return (
    <span
      key={status}
      className={`inline-block rounded-full px-3 py-1 text-xs font-semibold whitespace-nowrap ${BADGE[status]}`}
    >
      {STATUS[status]}
    </span>
  );
}

export function Heading({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
      <h1 className="text-3xl md:text-5xl">{children}</h1>
      {action}
    </div>
  );
}
