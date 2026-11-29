"use client";

import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChangePasswordForm } from "@/components/common/password-form";
import { Spinner } from "@/components/common/states";
import { useSignOut } from "@/components/layout/session";
import { useMe } from "@/lib/api/queries";

export default function ChangePasswordPage() {
  const me = useMe();
  const router = useRouter();
  const queryClient = useQueryClient();
  const signOut = useSignOut();
  const forced = me.data?.mustChangePassword;

  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="w-full max-w-md rounded-2xl border bg-card p-8 shadow-sm">
        {/* eslint-disable-next-line @next/next/no-img-element -- static SVG brand mark */}
        <img src="/brand/RichBakeMark.svg" alt="" className="mb-6 size-10 rounded-xl" />
        <h1 className="text-2xl font-extrabold">
          {forced ? "Set a new password" : "Change password"}
        </h1>
        <p className="mt-1 mb-6 text-sm text-muted-foreground">
          {forced
            ? "You must replace the temporary password before continuing."
            : "Changing your password signs you out on every other device, including the RichBake Go app."}
        </p>
        {me.isPending ? (
          <Spinner />
        ) : (
          <ChangePasswordForm
            onDone={async () => {
              await queryClient.invalidateQueries({ queryKey: ["me"] });
              router.replace("/");
            }}
          />
        )}
        <div className="mt-6 flex justify-between text-sm">
          {forced ? (
            <span />
          ) : (
            <Link href="/" className="font-medium text-primary hover:underline">
              Back to dashboard
            </Link>
          )}
          <button
            type="button"
            onClick={() => void signOut()}
            className="font-medium text-muted-foreground hover:text-foreground"
          >
            Sign out
          </button>
        </div>
      </div>
    </main>
  );
}
