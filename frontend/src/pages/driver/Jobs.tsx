import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { api, type Order } from "../../api/client";
import { OrderRow } from "../../components/OrderRow";
import { Card, Heading, Waiting } from "../../components/ui";
import { when } from "../../lib/format";

export function Jobs() {
  const jobs = useQuery({
    queryKey: ["jobs"],
    queryFn: () => api<Order[]>("/drivers/orders"),
    refetchInterval: 10_000,
  });
  if (!jobs.data) return <Waiting error={jobs.error} retry={jobs.refetch} />;
  const open = jobs.data.filter((job) => job.status !== "DELIVERED");
  const done = jobs.data.filter((job) => job.status === "DELIVERED");

  return (
    <>
      <Heading>Your jobs</Heading>
      {open.length === 0 && <Card className="text-muted">No open jobs. New ones appear here by themselves.</Card>}
      <List jobs={open} />
      {done.length > 0 && <h2 className="mt-10 mb-4 text-xl">Delivered</h2>}
      <List jobs={done} />
    </>
  );
}

function List({ jobs }: { jobs: Order[] }) {
  return (
    <div className="space-y-3">
      {jobs.map((job) => (
        <Link
          key={job.id}
          to={`/driver/jobs/${job.id}`}
          className="block animate-rise rounded-2xl border border-line bg-white p-4 transition hover:border-cobalt"
        >
          <OrderRow order={job} detail={`${when(job.scheduled_time)}, ${job.delivery_address}`} />
        </Link>
      ))}
    </div>
  );
}
