import { useInfiniteQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { api, type Order } from "../api/client";
import { Button, Waiting } from "./ui";

const PAGE = 20;

/** A list of orders that refreshes itself and loads older ones on request. */
export function OrderList({ path, empty, row }: { path: string; empty: ReactNode; row: (order: Order) => ReactNode }) {
  const orders = useInfiniteQuery({
    queryKey: ["orders", path],
    queryFn: ({ pageParam }) => api<Order[]>(`${path}?limit=${PAGE}${pageParam ? `&before_id=${pageParam}` : ""}`),
    initialPageParam: 0,
    getNextPageParam: (page) => (page.length === PAGE ? page.at(-1)?.id : undefined),
    refetchInterval: 10_000,
  });
  if (!orders.data) return <Waiting error={orders.error} retry={orders.refetch} />;
  const all = orders.data.pages.flat();
  if (all.length === 0) return empty;
  return (
    <div className="space-y-3">
      {all.map(row)}
      {orders.hasNextPage && (
        <Button look="quiet" size="sm" busy={orders.isFetchingNextPage} onClick={() => orders.fetchNextPage()}>
          Show older orders
        </Button>
      )}
    </div>
  );
}
