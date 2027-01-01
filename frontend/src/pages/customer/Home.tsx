import { Link } from "react-router-dom";
import { FuelPicture } from "../../components/brand";
import { OrderList } from "../../components/OrderList";
import { OrderRow } from "../../components/OrderRow";
import { Card, Heading, buttonLook } from "../../components/ui";
import { deliverBy, naira } from "../../lib/format";

export function CustomerHome() {
  return (
    <>
      <Heading
        action={
          <Link to="/order" className={buttonLook()}>
            Order now
          </Link>
        }
      >
        Your orders
      </Heading>
      <OrderList
        path="/orders"
        empty={
          <Card className="flex items-center gap-6 p-8">
            <FuelPicture fuel="PETROL_PMS" className="h-32 w-auto" />
            <p className="max-w-xs text-muted">Nothing here yet. Order before they take light.</p>
          </Card>
        }
        row={(order) => (
          <Link
            key={order.id}
            to={`/app/orders/${order.id}`}
            className="block rounded-3xl bg-white p-4 shadow-[0_1px_2px_rgb(13_30_63/.06)] transition hover:-translate-y-0.5 hover:shadow-lg"
          >
            <OrderRow order={order} detail={`${naira(order.total_kobo)}, ${deliverBy(order)}`} />
          </Link>
        )}
      />
    </>
  );
}
