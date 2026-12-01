"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { apiGet, apiList, apiListAll, errorMessage } from "./client";
import type {
  AppNotification,
  Customer,
  Dashboard,
  Leaderboard,
  LowStock,
  Me,
  NotificationPreferences,
  Order,
  PreferredTime,
  Product,
  Receipt,
  ReceiptBook,
  Rep,
  RepDetail,
  RepStockSummary,
  SalesReport,
  StockMovement,
  StockOverview,
  StockRequest,
  TopCustomers,
  TopProducts,
  WarehouseRow,
} from "@/lib/types";

/**
 * Every RichBake endpoint the portal reads lives here. Query keys start with a domain name so a
 * mutation can refresh everything it affects with `invalidate(["orders", "dashboard"])`.
 */
type Params = Record<string, string | number | boolean | undefined>;
export type Domain =
  | "me"
  | "dashboard"
  | "reps"
  | "orders"
  | "customers"
  | "products"
  | "stock"
  | "stockRequests"
  | "receiptBooks"
  | "reports"
  | "notifications";

/** Polling interval for figures that change as reps sell (the API has no push channel for the web). */
export const LIVE_REFRESH_MS = 60_000;

export const useMe = () =>
  useQuery({ queryKey: ["me"], queryFn: () => apiGet<Me>("/auth/me"), staleTime: 5 * 60_000 });

export const useDashboard = () =>
  useQuery({
    queryKey: ["dashboard"],
    queryFn: () => apiGet<Dashboard>("/reports/dashboard"),
    refetchInterval: LIVE_REFRESH_MS,
  });

export const useUnreadCount = () =>
  useQuery({
    queryKey: ["notifications", "unread"],
    queryFn: () => apiGet<{ count: number }>("/notifications/unread-count"),
    refetchInterval: LIVE_REFRESH_MS,
  });

export const useNotifications = (params: Params) =>
  useQuery({
    queryKey: ["notifications", "list", params],
    queryFn: () => apiList<AppNotification>("/notifications", params),
    placeholderData: keepPreviousData,
  });

export const useNotificationPreferences = () =>
  useQuery({
    queryKey: ["notifications", "preferences"],
    queryFn: () => apiGet<NotificationPreferences>("/notifications/preferences"),
  });

// ── Reps ───────────────────────────────────────────────────────────────────
export const useReps = (params: Params) =>
  useQuery({
    queryKey: ["reps", "list", params],
    queryFn: () => apiList<Rep>("/users", { include: "summary", ...params }),
    placeholderData: keepPreviousData,
  });

/** All reps (active and inactive) for filters and pickers. */
export const useAllReps = () =>
  useQuery({
    queryKey: ["reps", "all"],
    queryFn: () => apiListAll<Rep>("/users", { status: "all" }),
    staleTime: 5 * 60_000,
  });

export const useRep = (id: string) =>
  useQuery({ queryKey: ["reps", "detail", id], queryFn: () => apiGet<RepDetail>(`/users/${id}`) });

export const useRepStock = (id: string) =>
  useQuery({
    queryKey: ["stock", "rep", id],
    queryFn: () => apiGet<RepStockSummary>(`/stock/reps/${id}`),
    enabled: Boolean(id),
  });

export const useRepSales = (id: string, params: Params) =>
  useQuery({
    queryKey: ["reports", "rep", id, params],
    queryFn: () => apiGet<SalesReport>(`/reports/sales/reps/${id}`, params),
    placeholderData: keepPreviousData,
  });

// ── Orders ─────────────────────────────────────────────────────────────────
export const useOrders = (params: Params, options: { enabled?: boolean } = {}) =>
  useQuery({
    queryKey: ["orders", "list", params],
    queryFn: () => apiList<Order>("/orders", params),
    placeholderData: keepPreviousData,
    ...options,
  });

export const useCancelledOrders = (params: Params) =>
  useQuery({
    queryKey: ["orders", "cancelled", params],
    queryFn: () => apiList<Order>("/orders/cancelled", params),
    placeholderData: keepPreviousData,
  });

export const useOrder = (id: string) =>
  useQuery({ queryKey: ["orders", "detail", id], queryFn: () => apiGet<Order>(`/orders/${id}`) });

export const useReceipt = (id: string) =>
  useQuery({
    queryKey: ["orders", "receipt", id],
    queryFn: () => apiGet<Receipt>(`/orders/${id}/receipt`),
  });

// ── Customers ──────────────────────────────────────────────────────────────
export const useCustomers = (params: Params) =>
  useQuery({
    queryKey: ["customers", "list", params],
    queryFn: () => apiList<Customer>("/customers", params),
    placeholderData: keepPreviousData,
  });

export const useCustomer = (id: string) =>
  useQuery({
    queryKey: ["customers", "detail", id],
    queryFn: () =>
      apiGet<{
        customer: Customer;
        recentOrders: Pick<
          Order,
          "id" | "orderNo" | "receiptNo" | "status" | "total" | "placedAt"
        >[];
      }>(`/customers/${id}`),
  });

export const useTopCustomers = (params: Params) =>
  useQuery({
    queryKey: ["reports", "topCustomers", params],
    queryFn: () => apiGet<TopCustomers>("/reports/customers/top", params),
  });

/** `repId` is required for admins; without it the API analyses the admin's own (empty) sales. */
export const usePreferredTime = (params: { repId: string; customerId?: string }) =>
  useQuery({
    queryKey: ["reports", "preferredTime", params],
    queryFn: () => apiGet<PreferredTime>("/reports/customers/preferred-time", params),
  });

// ── Products & stock ───────────────────────────────────────────────────────
export const useProducts = (params: Params) =>
  useQuery({
    queryKey: ["products", "list", params],
    queryFn: () => apiList<Product>("/products", { status: "all", ...params }),
    placeholderData: keepPreviousData,
  });

export const useActiveProducts = () =>
  useQuery({
    queryKey: ["products", "active"],
    queryFn: () => apiListAll<Product>("/products"),
    staleTime: 60_000,
  });

export const useWarehouse = () =>
  useQuery({
    queryKey: ["stock", "warehouse"],
    queryFn: () => apiGet<WarehouseRow[]>("/stock/warehouse"),
  });

export const useStockOverview = () =>
  useQuery({
    queryKey: ["stock", "overview"],
    queryFn: () => apiGet<StockOverview>("/stock/overview"),
    refetchInterval: LIVE_REFRESH_MS,
  });

export const useStockRequests = (params: Params) =>
  useQuery({
    queryKey: ["stockRequests", "list", params],
    queryFn: () => apiList<StockRequest>("/stock-requests", params),
    placeholderData: keepPreviousData,
    refetchInterval: LIVE_REFRESH_MS,
  });

/** Requests waiting for the admin; shown as a count in the menu. */
export const usePendingStockRequests = () =>
  useQuery({
    queryKey: ["stockRequests", "pendingCount"],
    queryFn: () => apiGet<{ count: number }>("/stock-requests/pending-count"),
    refetchInterval: LIVE_REFRESH_MS,
  });

export const useLowStock = () =>
  useQuery({
    queryKey: ["stock", "low"],
    queryFn: () => apiGet<LowStock>("/stock/low"),
    refetchInterval: LIVE_REFRESH_MS,
  });

export const useMovements = (params: Params) =>
  useQuery({
    queryKey: ["stock", "movements", params],
    queryFn: () => apiList<StockMovement>("/stock/movements", params),
    placeholderData: keepPreviousData,
  });

// ── Receipt books ──────────────────────────────────────────────────────────
export const useReceiptBooks = (params: Params) =>
  useQuery({
    queryKey: ["receiptBooks", "list", params],
    queryFn: () => apiList<ReceiptBook>("/receipt-books", params),
    placeholderData: keepPreviousData,
  });

// ── Reports ────────────────────────────────────────────────────────────────
export const useSalesOverview = (params: Params) =>
  useQuery({
    queryKey: ["reports", "overview", params],
    queryFn: () => apiGet<SalesReport>("/reports/sales/overview", params),
    placeholderData: keepPreviousData,
  });

export const useLeaderboard = (params: Params) =>
  useQuery({
    queryKey: ["reports", "leaderboard", params],
    queryFn: () => apiGet<Leaderboard>("/reports/leaderboard/reps", params),
    placeholderData: keepPreviousData,
  });

export const useTopProducts = (params: Params) =>
  useQuery({
    queryKey: ["reports", "topProducts", params],
    queryFn: () => apiGet<TopProducts>("/reports/products/top", params),
    placeholderData: keepPreviousData,
  });

// ── Mutations ──────────────────────────────────────────────────────────────
/**
 * Runs a backend action, shows the outcome and refreshes the affected data. Business rules and
 * permissions are enforced by the API; failures surface the API's own message.
 */
export function useAction<TInput, TResult>(
  action: (input: TInput) => Promise<TResult>,
  options: {
    invalidate: Domain[];
    success?: string | ((result: TResult, input: TInput) => string);
    onSuccess?: (result: TResult, input: TInput) => void;
  }
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: action,
    onSuccess: async (result, input) => {
      await Promise.all(
        options.invalidate.map((domain) => queryClient.invalidateQueries({ queryKey: [domain] }))
      );
      const message =
        typeof options.success === "function" ? options.success(result, input) : options.success;
      if (message) toast.success(message);
      options.onSuccess?.(result, input);
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}
