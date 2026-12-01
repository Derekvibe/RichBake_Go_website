"use client";

import { KeyRound, LogOut, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ScrollArea } from "@/components/ui/scroll-area";
import { usePendingStockRequests } from "@/lib/api/queries";
import { initials } from "@/lib/format";
import { cn } from "@/lib/utils";
import { isActivePath, NAV_SECTIONS } from "./nav";
import { useSession } from "./session";

export function Sidebar({ open, onClose }: { open: boolean; onClose: () => void }) {
  const pathname = usePathname();
  const { me, signOut } = useSession();
  const pendingRequests = usePendingStockRequests();
  const waiting = pendingRequests.data?.count ?? 0;
  const closeOnMobile = () => {
    if (window.innerWidth < 1024) onClose();
  };

  return (
    <>
      {open ? (
        <div
          className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm lg:hidden"
          onClick={onClose}
          aria-hidden
        />
      ) : null}
      <aside
        className={cn(
          "sidebar-gradient no-print fixed top-0 left-0 z-50 flex h-screen w-64 flex-col text-sidebar-foreground shadow-2xl transition-transform duration-300 lg:sticky lg:translate-x-0",
          open ? "translate-x-0" : "-translate-x-full"
        )}
        aria-label="Main navigation"
      >
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <Link href="/" className="flex items-center gap-2.5" onClick={closeOnMobile}>
            {/* eslint-disable-next-line @next/next/no-img-element -- static SVG brand mark */}
            <img src="/brand/RichBakeMark.svg" alt="" className="size-8 rounded-lg" />
            <span className="leading-tight">
              <span className="block text-lg font-extrabold">RichBake</span>
              <span className="block text-[10px] font-bold tracking-widest text-primary uppercase">
                Admin portal
              </span>
            </span>
          </Link>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-white/60 hover:bg-white/10 hover:text-white lg:hidden"
            aria-label="Close menu"
          >
            <X className="size-4" />
          </button>
        </div>

        <ScrollArea className="min-h-0 flex-1">
          <nav className="flex flex-col gap-5 px-3 py-4">
            {NAV_SECTIONS.map((section) => (
              <div key={section.title}>
                <p className="mb-1.5 px-3 text-[10px] font-bold tracking-widest text-white/35 uppercase">
                  {section.title}
                </p>
                <ul className="flex flex-col gap-0.5">
                  {section.items.map((item) => {
                    const active = isActivePath(pathname, item.href);
                    return (
                      <li key={item.href}>
                        <Link
                          href={item.href}
                          onClick={closeOnMobile}
                          aria-current={active ? "page" : undefined}
                          className={cn(
                            "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                            active
                              ? "bg-primary text-primary-foreground shadow-sm"
                              : "text-white/70 hover:bg-white/10 hover:text-white"
                          )}
                        >
                          <item.icon className="size-4 shrink-0" aria-hidden />
                          <span className="flex-1">{item.name}</span>
                          {item.href === "/stock-requests" && waiting ? (
                            <span
                              className="rounded-full bg-destructive px-2 py-0.5 text-[11px] font-bold text-white"
                              aria-label={`${waiting} waiting`}
                            >
                              {waiting}
                            </span>
                          ) : null}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </nav>
        </ScrollArea>

        <div className="border-t border-white/10 p-3">
          <div className="mb-2 flex items-center gap-3 px-2 py-1">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/25 text-sm font-bold text-white">
              {initials(me.name)}
            </span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold">{me.name}</span>
              <span className="block truncate text-xs text-white/50">{me.phone}</span>
            </span>
          </div>
          <Link
            href="/change-password"
            className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm text-white/70 hover:bg-white/10 hover:text-white"
          >
            <KeyRound className="size-4" aria-hidden /> Change password
          </Link>
          <button
            type="button"
            onClick={() => void signOut()}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm text-white/70 hover:bg-white/10 hover:text-white"
          >
            <LogOut className="size-4" aria-hidden /> Sign out
          </button>
        </div>
      </aside>
    </>
  );
}
