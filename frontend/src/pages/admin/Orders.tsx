import { Assign } from "../../components/Assign";
import { OrderList } from "../../components/OrderList";
import { OrderRow } from "../../components/OrderRow";
import { Card, Heading } from "../../components/ui";
import { deliverBy, naira } from "../../lib/format";

export function AdminOrders() {
  return (
    <>
      <Heading>Orders</Heading>
      <OrderList
        path="/admin/orders"
        empty={<Card className="text-muted">No orders yet.</Card>}
        row={(order) => (
          <Card key={order.id} className="p-4!">
            <OrderRow order={order} detail={`${naira(order.total_kobo)}, ${order.customer_name}, ${deliverBy(order).toLowerCase()}. ${order.delivery_address}`}>
              <Assign order={order} />
            </OrderRow>
          </Card>
        )}
      />
    </>
  );
}
