"use client";

import { Loader2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Field } from "@/components/common/fields";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { changePassword, errorMessage } from "@/lib/api/client";

/** Same policy as the RichBake API (`passwordSchema` in backend/shared). */
export function passwordProblem(value: string) {
  if (value.length < 8) return "Use at least 8 characters";
  if (value.length > 128) return "Password is too long";
  if (!/[a-zA-Z]/.test(value) || !/[0-9]/.test(value))
    return "Include at least one letter and one number";
  return "";
}

export function ChangePasswordForm({ onDone }: { onDone: () => void }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [pending, setPending] = useState(false);

  const errors = {
    current: current ? "" : "Enter your current password",
    next: passwordProblem(next) || (next && next === current ? "Choose a different password" : ""),
    confirm: confirm === next ? "" : "Passwords do not match",
  };

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setSubmitted(true);
    if (errors.current || errors.next || errors.confirm) return;
    setPending(true);
    try {
      await changePassword({ currentPassword: current, newPassword: next });
      toast.success("Password changed. Other devices have been signed out.");
      onDone();
    } catch (error) {
      toast.error(errorMessage(error));
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-4" noValidate>
      <Field label="Current password" error={submitted ? errors.current : undefined}>
        {(props) => (
          <Input
            {...props}
            placeholder="Enter your current password"
            type="password"
            autoComplete="current-password"
            value={current}
            onChange={(event) => setCurrent(event.target.value)}
          />
        )}
      </Field>
      <Field
        label="New password"
        error={submitted ? errors.next : undefined}
        hint="At least 8 characters with a letter and a number"
      >
        {(props) => (
          <Input
            {...props}
            placeholder="At least 8 characters, with a letter and a number"
            type="password"
            autoComplete="new-password"
            value={next}
            onChange={(event) => setNext(event.target.value)}
          />
        )}
      </Field>
      <Field label="Confirm new password" error={submitted ? errors.confirm : undefined}>
        {(props) => (
          <Input
            {...props}
            placeholder="Type the new password again"
            type="password"
            autoComplete="new-password"
            value={confirm}
            onChange={(event) => setConfirm(event.target.value)}
          />
        )}
      </Field>
      <Button type="submit" disabled={pending}>
        {pending ? <Loader2 className="animate-spin" /> : null}
        Change password
      </Button>
    </form>
  );
}
