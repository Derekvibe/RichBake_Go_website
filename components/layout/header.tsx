"use client";

import { useIsFetching, useQueryClient } from "@tanstack/react-query";
import { Bell, Menu, RefreshCw } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";
import { useUnreadCount } from "@/lib/api/queries";
import { cn } from "@/lib/utils";
import { pageTitle } from "./nav";

export function Header({ onMenuClick }: { onMenuClick: () => void }) {
  const pathname = usePathname();
  const unread = useUnreadCount();
  const queryClient = useQueryClient();
  const fetching = useIsFetching() > 0;
  const count = unread.data?.count ?? 0;

  return (
    <header className="no-print sticky top-0 z-30 flex h-14 items-center gap-3 border-b bg-card/90 px-4 backdrop-blur sm:px-6">
      <Button
        variant="ghost"
        size="icon"
        className="lg:hidden"
        onClick={onMenuClick}
        aria-label="Open menu"
      >
        <Menu className="size-5" />
      </Button>
      <p className="min-w-0 flex-1 truncate text-base font-bold">{pageTitle(pathname)}</p>
      <Button
        variant="ghost"
        size="icon"
        onClick={() => void queryClient.invalidateQueries()}
        aria-label="Refresh data"
        title="Refresh data"
      >
        <RefreshCw className={cn("size-4", fetching && "animate-spin")} />
      </Button>
      <Link
        href="/notifications"
        className="relative inline-flex size-9 items-center justify-center rounded-md hover:bg-accent"
        aria-label={`Notifications, ${count} unread`}
      >
        <Bell className="size-5 text-muted-foreground" />
        {count ? (
          <span className="absolute -top-0.5 -right-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-white">
            {count > 99 ? "99+" : count}
          </span>
        ) : null}
      </Link>
    </header>
  );
}
