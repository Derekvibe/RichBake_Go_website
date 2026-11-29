"use client";

import { useState } from "react";
import { Header } from "@/components/layout/header";
import { SessionGate } from "@/components/layout/session";
import { Sidebar } from "@/components/layout/sidebar";

export default function PortalLayout({ children }: { children: React.ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false);
  return (
    <SessionGate>
      <div className="flex min-h-screen">
        <Sidebar open={menuOpen} onClose={() => setMenuOpen(false)} />
        <div className="flex min-w-0 flex-1 flex-col">
          <Header onMenuClick={() => setMenuOpen((open) => !open)} />
          <main className="page-enter mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6 lg:p-8">
            {children}
          </main>
        </div>
      </div>
    </SessionGate>
  );
}
