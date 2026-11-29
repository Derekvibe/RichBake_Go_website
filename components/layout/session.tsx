"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect } from "react";
import { ErrorState, Spinner } from "@/components/common/states";
import { errorMessage, sessionRequest } from "@/lib/api/client";
import { useMe } from "@/lib/api/queries";
import type { Me } from "@/lib/types";

type SessionValue = { me: Me; signOut: () => Promise<void> };
const SessionContext = createContext<SessionValue | null>(null);

export function useSession() {
  const value = useContext(SessionContext);
  if (!value) throw new Error("useSession must be used inside <SessionGate>");
  return value;
}

export function useSignOut() {
  const queryClient = useQueryClient();
  return useCallback(async () => {
    await sessionRequest("/api/session/logout").catch(() => undefined);
    queryClient.clear();
    window.location.assign("/login?reason=signedOut");
  }, [queryClient]);
}

/**
 * Loads the signed-in user and renders the portal only for the RichBake administrator. The API
 * enforces the role on every call; this gate keeps other accounts out of the interface.
 */
export function SessionGate({ children }: { children: React.ReactNode }) {
  const me = useMe();
  const router = useRouter();
  const signOut = useSignOut();

  useEffect(() => {
    if (!me.data) return;
    if (me.data.role !== "admin") void signOut();
    else if (me.data.mustChangePassword) router.replace("/change-password");
  }, [me.data, router, signOut]);

  if (me.isPending) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Spinner label="Opening RichBake Admin" />
      </div>
    );
  }
  if (me.isError) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <ErrorState message={errorMessage(me.error)} onRetry={() => me.refetch()} />
      </div>
    );
  }
  if (me.data.role !== "admin" || me.data.mustChangePassword) return null;

  return (
    <SessionContext.Provider value={{ me: me.data, signOut }}>{children}</SessionContext.Provider>
  );
}
