"use client";

import { Eye, EyeOff, Loader2 } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { Field } from "@/components/common/fields";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { errorMessage, sessionRequest } from "@/lib/api/client";

const REASONS: Record<string, string> = {
  expired: "Your session has ended. Please sign in again.",
  inactive: "This account has been deactivated.",
  signedOut: "You have signed out.",
};

/** Only same-site relative paths are allowed as a post-login destination. */
function safeNext(value: string | null) {
  return value && value.startsWith("/") && !value.startsWith("//") ? value : "/";
}

export function LoginForm() {
  const params = useSearchParams();
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const notice = REASONS[params.get("reason") ?? ""];

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!phone.trim() || !password) {
      setError("Enter your phone number and password.");
      return;
    }
    setPending(true);
    setError("");
    try {
      const { user } = await sessionRequest<{ user: { mustChangePassword: boolean } }>(
        "/api/session/login",
        { phone: phone.trim(), password }
      );
      // A full navigation makes the page guard see the new session cookie.
      window.location.assign(
        user.mustChangePassword ? "/change-password" : safeNext(params.get("next"))
      );
    } catch (caught) {
      setError(errorMessage(caught));
      setPassword("");
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-8 grid gap-5" noValidate>
      {notice && !error ? (
        <p className="rounded-lg border border-primary/20 bg-secondary px-3 py-2 text-sm text-primary-dark">
          {notice}
        </p>
      ) : null}
      {error ? (
        <p
          role="alert"
          className="rounded-lg border border-destructive/20 bg-destructive-soft px-3 py-2 text-sm text-destructive"
        >
          {error}
        </p>
      ) : null}
      <Field label="Phone number">
        {(props) => (
          <Input
            {...props}
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="e.g. 0801 234 5678"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            disabled={pending}
            className="h-11 bg-card"
          />
        )}
      </Field>
      <Field label="Password">
        {(props) => (
          <div className="relative">
            <Input
              {...props}
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              disabled={pending}
              className="h-11 bg-card pr-11"
            />
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-1.5 text-muted-foreground hover:text-foreground"
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
        )}
      </Field>
      <Button type="submit" size="lg" className="h-11 font-semibold" disabled={pending}>
        {pending ? <Loader2 className="animate-spin" /> : null}
        Sign in
      </Button>
      <p className="text-center text-xs text-muted-foreground">
        Sales reps sign in on the RichBake Go mobile app.
      </p>
    </form>
  );
}
