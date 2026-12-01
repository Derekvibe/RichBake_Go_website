"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { BellRing, CheckCheck } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { PageHeader, Panel } from "@/components/common/page-header";
import { Pagination } from "@/components/common/pagination";
import { EmptyState, ErrorState, Spinner } from "@/components/common/states";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { apiSend, errorMessage } from "@/lib/api/client";
import { useAction, useNotificationPreferences, useNotifications } from "@/lib/api/queries";
import { formatDateTime, formatRelative } from "@/lib/format";
import type { AppNotification, NotificationPreferences } from "@/lib/types";
import { cn } from "@/lib/utils";

const PREFERENCES: { key: keyof NotificationPreferences; label: string; hint: string }[] = [
  {
    key: "newOrder",
    label: "New orders",
    hint: "Every order a rep takes (off by default; can be frequent)",
  },
  { key: "dailySummary", label: "Daily summary", hint: "Sales totals at 21:00 every day" },
  { key: "lowStock", label: "Low stock", hint: "Warehouse products at or below their alert level" },
  { key: "orderCancelled", label: "Order cancellations", hint: "When a rep cancels an order" },
  {
    key: "receiptBookLow",
    label: "Receipt books running out",
    hint: "When a rep's book has 10 numbers left",
  },
  { key: "stockIssued", label: "Stock issued", hint: "Confirmation of stock moved to reps" },
  { key: "accountAlerts", label: "Account alerts", hint: "Security and account changes" },
  { key: "stockRequests", label: "Stock requests", hint: "When a rep asks for stock" },
];

function linkFor(notification: AppNotification) {
  if (notification.linkType === "order" && notification.linkId)
    return `/orders/${notification.linkId}`;
  if (notification.linkType === "rep" && notification.linkId) return `/reps/${notification.linkId}`;
  if (notification.linkType === "product") return "/inventory?tab=low";
  if (notification.linkType === "stockRequest") return "/stock-requests";
  return null;
}

export default function NotificationsPage() {
  const [page, setPage] = useState(1);
  const list = useNotifications({ page, limit: 20 });
  const preferences = useNotificationPreferences();
  const queryClient = useQueryClient();

  const markRead = useAction((id: string) => apiSend("PATCH", `/notifications/${id}/read`), {
    invalidate: ["notifications"],
  });
  const markAll = useAction(() => apiSend<{ updated: number }>("POST", "/notifications/read-all"), {
    invalidate: ["notifications"],
    success: (result) =>
      result.updated ? `${result.updated} marked as read` : "Everything is already read",
  });
  const savePreference = useMutation({
    mutationFn: (change: Partial<NotificationPreferences>) =>
      apiSend<NotificationPreferences>("PATCH", "/notifications/preferences", change),
    onMutate: (change) =>
      queryClient.setQueryData<NotificationPreferences>(
        ["notifications", "preferences"],
        (current) => (current ? { ...current, ...change } : current)
      ),
    onError: (error) => toast.error(errorMessage(error)),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["notifications", "preferences"] }),
  });

  return (
    <>
      <PageHeader
        title="Notifications"
        description="Alerts RichBake sends to the administrator. The same inbox appears in the RichBake Go app."
        actions={
          <Button
            variant="outline"
            onClick={() => markAll.mutate(undefined)}
            disabled={markAll.isPending}
          >
            <CheckCheck /> Mark all as read
          </Button>
        }
      />
      <div className="grid gap-6 xl:grid-cols-3">
        <Panel className="xl:col-span-2">
          {list.isPending ? (
            <div className="p-5">
              <Spinner />
            </div>
          ) : list.isError ? (
            <ErrorState message={errorMessage(list.error)} onRetry={() => list.refetch()} />
          ) : !list.data.items.length ? (
            <EmptyState title="No notifications yet" icon={BellRing} />
          ) : (
            <ul className="divide-y">
              {list.data.items.map((notification) => {
                const href = linkFor(notification);
                const unread = !notification.readAt;
                return (
                  <li
                    key={notification.id}
                    className={cn("flex gap-4 px-5 py-4", unread && "bg-secondary/40")}
                  >
                    <span
                      className={cn(
                        "mt-1.5 size-2 shrink-0 rounded-full",
                        unread ? "bg-primary" : "bg-transparent"
                      )}
                      aria-hidden
                    />
                    <div className="min-w-0 flex-1">
                      <p className={cn("text-sm", unread ? "font-bold" : "font-medium")}>
                        {notification.title}
                      </p>
                      <p className="text-sm text-muted-foreground">{notification.body}</p>
                      <p
                        className="mt-1 text-xs text-muted-foreground"
                        title={formatDateTime(notification.createdAt)}
                      >
                        {formatRelative(notification.createdAt)}
                        {unread ? <span className="sr-only"> · unread</span> : null}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      {href ? (
                        <Button asChild variant="ghost" size="sm">
                          <Link
                            href={href}
                            onClick={() => unread && markRead.mutate(notification.id)}
                          >
                            Open
                          </Link>
                        </Button>
                      ) : null}
                      {unread ? (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => markRead.mutate(notification.id)}
                        >
                          Mark read
                        </Button>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          <Pagination meta={list.data?.meta} onPageChange={setPage} />
        </Panel>

        <Panel
          title="What to notify me about"
          description="Applies to this inbox and push alerts on your phone"
        >
          <div className="grid gap-4 p-5">
            {preferences.isPending ? (
              <Spinner />
            ) : preferences.isError ? (
              <ErrorState
                message={errorMessage(preferences.error)}
                onRetry={() => preferences.refetch()}
              />
            ) : (
              PREFERENCES.map((item) => (
                <div key={item.key} className="flex items-start gap-3">
                  <Checkbox
                    id={`pref-${item.key}`}
                    checked={preferences.data[item.key]}
                    onCheckedChange={(checked) =>
                      savePreference.mutate({ [item.key]: checked === true })
                    }
                    className="mt-0.5"
                  />
                  <Label htmlFor={`pref-${item.key}`} className="grid gap-0.5 font-normal">
                    <span className="font-medium">{item.label}</span>
                    <span className="text-xs text-muted-foreground">{item.hint}</span>
                  </Label>
                </div>
              ))
            )}
          </div>
        </Panel>
      </div>
    </>
  );
}
