import { useQuery } from "@tanstack/react-query";
import { api, type CatalogItem, type Config, type Order, type OrderDetail, type OrderStatus } from "./client";

export const useConfig = () =>
  useQuery({ queryKey: ["config"], queryFn: () => api<Config>("/config"), staleTime: Infinity });

export const useCatalog = () =>
  useQuery({ queryKey: ["catalog"], queryFn: () => api<CatalogItem[]>("/catalog") });

/** Where the last order went, to offer it again. */
export const useLastAddress = (enabled: boolean) =>
  useQuery({
    queryKey: ["orders", "last"],
    queryFn: () => api<Order[]>("/orders?limit=1"),
    select: (orders) => orders[0]?.delivery_address,
    enabled,
  });

const FINISHED: OrderStatus[] = ["DELIVERED", "UNDELIVERED", "CANCELLED"];

/** `live` is whether the server is telling us about changes. Some office networks block that line,
 *  so without it the page asks again every few seconds. */
export const useOrder = (id: string | undefined, live = true) =>
  useQuery({
    queryKey: ["order", id],
    queryFn: () => api<OrderDetail>(`/orders/${id}`),
    refetchInterval: ({ state }) => (live || FINISHED.includes(state.data?.status ?? "PENDING") ? false : 5_000),
  });
