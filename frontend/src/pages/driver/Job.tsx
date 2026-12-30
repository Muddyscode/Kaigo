import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../../api/client";
import { useConfig, useOrder } from "../../api/queries";
import { useOrderUpdates } from "../../api/useOrderUpdates";
import { JerryCan } from "../../components/brand";
import { Button, Card, Icon, Problem, StatusBadge, Waiting, buttonLook } from "../../components/ui";
import { FUEL, liters, when } from "../../lib/format";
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
        <Icon name="back" className="size-4" /> Your jobs
      </Link>
      <div className="mt-4 mb-6 flex items-center justify-between gap-4">
        <h1 className="text-3xl">Job #{data.id}</h1>
        <StatusBadge status={data.status} />
      </div>

      <Card className="space-y-5">
        <div className="flex items-center gap-4">
          <JerryCan fuel={data.fuel_type} className="h-20 w-auto" />
          <p className="font-display text-2xl font-extrabold">
            {liters(data.quantity_liters)}
            <span className="block font-sans text-base font-normal text-muted">{FUEL[data.fuel_type]}</span>
          </p>
        </div>
        <p className="flex gap-3">
          <Icon name="clock" className="text-cobalt" /> {when(data.scheduled_time)}
        </p>
        <p className="flex gap-3">
          <Icon name="pin" className="text-cobalt" /> {data.delivery_address}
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
              <Icon name="phone" className="size-4" /> Call {data.customer_name}
            </a>
          ) : (
            <span className="text-sm text-muted">{data.customer_name} left no phone number.</span>
          )}
        </div>
      </Card>

      {data.status === "IN_PROGRESS" && (
        <div className="mt-4 rounded-2xl border border-line bg-white p-4 text-sm">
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
          <Button look="go" busy={move.isPending} onClick={() => move.mutate("deliver")} className="w-full">
            <Icon name="check" /> Delivered
          </Button>
        )}
      </div>
      <div className="mt-4 empty:hidden">
        <Problem error={move.error} />
      </div>
    </div>
  );
}
