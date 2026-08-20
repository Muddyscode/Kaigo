const COLORS: Record<string, string> = {
  PENDING: "bg-cream/10 text-cream",
  PAID: "bg-amber/20 text-amber",
  ACCEPTED: "bg-amber/30 text-amber",
  IN_PROGRESS: "bg-go/30 text-green-200",
  DELIVERED: "bg-go text-white",
  CANCELLED: "bg-red-900/40 text-red-200",
};

export function StatusBadge({ status }: { status: string }) {
  return (
    <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${COLORS[status] ?? "bg-line"}`}>
      {status.replace("_", " ")}
    </span>
  );
}
