import { useQuery } from "@tanstack/react-query";
import { api, type CatalogItem, type Config, type Order, type OrderDetail } from "./client";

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

export const useOrder = (id: string | undefined) =>
  useQuery({ queryKey: ["order", id], queryFn: () => api<OrderDetail>(`/orders/${id}`) });
