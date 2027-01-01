import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../../api/client";
import { useConfig, useOrder } from "../../api/queries";
import { useOrderUpdates } from "../../api/useOrderUpdates";
import { FuelPicture } from "../../components/brand";
import { Button, Card, Icon, Problem, StatusBadge, Waiting, buttonLook } from "../../components/ui";
import { FUEL, amount, deliverBy } from "../../lib/format";
import { useShareLocation } from "./useShareLocation";

export function Job() {
  const { id } = useParams();
  const navigate = useNavigate();
  const demo = useConfig().data?.demo_mode;
  const job = useOrder(id);
  useOrderUpdates(id);
  const [simulated, setSimulated] = useState(false);
  const problem = useShareLocation(id, job.data?.status === "IN_PROGRESS", simulated ? "demo" : "phone");

  const move = useMutation({
    mutationFn: (step: "start" | "reject" | "deliver") => api(`/drivers/orders/${id}/${step}`, "POST"),
    onSuccess: (_, step) => step === "reject" && navigate("/driver"),
  });

  if (!job.data) return <Waiting error={job.error} retry={job.refetch} />;
  const { data } = job;

  return (
    <div className="mx-auto max-w-xl">
      <Link to="/driver" className="inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-navy">
        <Icon name="back" size={16} /> Your jobs
      </Link>
      <div className="mt-4 mb-6 flex items-center justify-between gap-4">
        <h1 className="text-3xl">Job #{data.id}</h1>
        <StatusBadge status={data.status} />
      </div>

      <Card className="space-y-5">
        <div className="flex items-center gap-4">
          <FuelPicture fuel={data.fuel_type} className="h-24 w-auto" />
          <p className="text-2xl font-semibold tracking-tight">
            {amount(data.quantity, data.unit)}
            <span className="block text-base font-normal text-muted">{FUEL[data.fuel_type]}</span>
          </p>
        </div>
        <p className="flex gap-3">
          <Icon name="clock" className="text-cobalt" /> {deliverBy(data)}
        </p>
        <p className="flex gap-3 rounded-2xl bg-crystal p-4 text-lg font-medium">
          <Icon name="pin" className="mt-1 text-cobalt" /> {data.delivery_address}
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <a
            className={buttonLook("quiet", "sm")}
            target="_blank"
            rel="noreferrer"
            href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(data.delivery_address)}`}
          >
            Open in Maps
          </a>
          {data.customer_phone ? (
            <a className={buttonLook("quiet", "sm")} href={`tel:${data.customer_phone.replace(/[^+\d]/g, "")}`}>
              <Icon name="phone" size={16} /> Call {data.customer_name}
            </a>
          ) : (
            <span className="text-sm text-muted">{data.customer_name} left no phone number.</span>
          )}
        </div>
      </Card>

      {data.status === "IN_PROGRESS" && (
        <div className="mt-4 rounded-3xl bg-white p-4 text-sm">
          <p className="flex items-center gap-2.5">
            <Icon name="signal" className={problem ? "text-danger" : "animate-live text-cobalt"} />
            {problem ?? "The customer can see where you are."}
          </p>
          {demo && (
            <label className="mt-3 flex cursor-pointer items-center gap-2.5 text-muted">
              <input
                type="checkbox"
                className="size-4 accent-cobalt"
                checked={simulated}
                onChange={(e) => setSimulated(e.target.checked)}
              />
              Send a made-up route instead of my location (demo)
            </label>
          )}
        </div>
      )}

      <div className="mt-5 flex flex-wrap gap-3">
        {data.status === "ACCEPTED" && (
          <>
            <Button busy={move.isPending} onClick={() => move.mutate("start")}>
              Start delivery
            </Button>
            <Button look="quiet" disabled={move.isPending} onClick={() => move.mutate("reject")}>
              Can't take it
            </Button>
          </>
        )}
        {data.status === "IN_PROGRESS" && (
          <>
            <Button look="go" busy={move.isPending} onClick={() => move.mutate("deliver")} className="w-full">
              <Icon name="check" /> Delivered
            </Button>
            <CouldNotDeliver orderId={data.id} />
          </>
        )}
      </div>
      <div className="mt-4 empty:hidden">
        <Problem error={move.error} />
      </div>
    </div>
  );
}

const REASONS = ["Nobody was there", "The address was not found", "It was not safe to deliver", "My vehicle broke down"];

/** Two presses, because this takes the job away from the driver. */
function CouldNotDeliver({ orderId }: { orderId: number }) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const fail = useMutation({
    mutationFn: (reason: string) => api(`/drivers/orders/${orderId}/fail`, "POST", { reason }),
    onSuccess: () => navigate("/driver"),
  });
  if (!open) {
    return (
      <Button look="quiet" onClick={() => setOpen(true)} className="w-full">
        I can't deliver this
      </Button>
    );
  }
  return (
    <Card className="w-full animate-rise">
      <h2 className="text-xl">What went wrong?</h2>
      <p className="mt-1 text-sm text-muted">Bring the fuel back. Another driver tries once, then the customer is refunded.</p>
      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        {REASONS.map((reason) => (
          <Button key={reason} look="quiet" size="sm" busy={fail.isPending && fail.variables === reason} disabled={fail.isPending} onClick={() => fail.mutate(reason)}>
            {reason}
          </Button>
        ))}
      </div>
      <button type="button" onClick={() => setOpen(false)} className="mt-4 text-sm font-medium text-muted hover:text-navy">
        Go back
      </button>
      <div className="mt-3 empty:hidden">
        <Problem error={fail.error} />
      </div>
    </Card>
  );
}
