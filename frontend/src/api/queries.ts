import { useQuery } from "@tanstack/react-query";
import { api, type CatalogItem, type Config, type OrderDetail } from "./client";

export const useConfig = () =>
  useQuery({ queryKey: ["config"], queryFn: () => api<Config>("/config"), staleTime: Infinity });

export const useCatalog = () =>
  useQuery({ queryKey: ["catalog"], queryFn: () => api<CatalogItem[]>("/catalog") });

export const useOrder = (id: string | undefined) =>
  useQuery({ queryKey: ["order", id], queryFn: () => api<OrderDetail>(`/orders/${id}`) });
