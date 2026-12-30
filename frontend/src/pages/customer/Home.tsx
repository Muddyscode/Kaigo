import { Link } from "react-router-dom";
import { JerryCan } from "../../components/brand";
import { OrderList } from "../../components/OrderList";
import { OrderRow } from "../../components/OrderRow";
import { Card, Heading, buttonLook } from "../../components/ui";
import { naira, when } from "../../lib/format";

export function CustomerHome() {
  return (
    <>
      <Heading
        action={
          <Link to="/app/new" className={buttonLook()}>
            Order fuel
          </Link>
        }
      >
        Your orders
      </Heading>
      <OrderList
        path="/orders"
        empty={
          <Card className="flex items-center gap-6 p-8">
            <JerryCan fuel="PETROL_PMS" level={0.08} className="h-28 w-auto" />
            <p className="max-w-xs text-muted">Nothing here yet. Your first order fills this up.</p>
          </Card>
        }
        row={(order) => (
          <Link
            key={order.id}
            to={`/app/orders/${order.id}`}
            className="block rounded-2xl border border-line bg-white p-4 transition hover:-translate-y-0.5 hover:border-cobalt"
          >
            <OrderRow order={order} detail={`${naira(order.total_kobo)}, for ${when(order.scheduled_time)}`} />
          </Link>
        )}
      />
    </>
  );
}
