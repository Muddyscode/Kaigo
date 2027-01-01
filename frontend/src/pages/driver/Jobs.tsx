import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { api, type Order } from "../../api/client";
import helmet from "../../assets/helmet.webp";
import { OrderRow } from "../../components/OrderRow";
import { Card, Heading, Waiting } from "../../components/ui";
import { deliverBy } from "../../lib/format";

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
      {open.length === 0 && (
        <Card className="grid overflow-hidden p-0! sm:grid-cols-2">
          <img src={helmet} alt="" width={900} height={673} className="h-52 w-full object-cover sm:h-64" />
          <div className="self-center p-6">
            <p className="font-display text-xl font-bold">No open jobs</p>
            <p className="mt-1 text-muted">New ones appear here by themselves.</p>
          </div>
        </Card>
      )}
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
          className="block animate-rise rounded-3xl bg-white p-4 shadow-[0_1px_2px_rgb(13_30_63/.06)] transition hover:-translate-y-0.5 hover:shadow-lg"
        >
          <OrderRow order={job} detail={`${deliverBy(job)}, ${job.delivery_address}`} />
        </Link>
      ))}
    </div>
  );
}
