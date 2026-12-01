"use client";

import { Check, Copy, Loader2 } from "lucide-react";
import { useState } from "react";
import { Field } from "@/components/common/fields";
import { passwordProblem } from "@/components/common/password-form";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { apiSend } from "@/lib/api/client";
import { useAction } from "@/lib/api/queries";
import type { Rep } from "@/lib/types";

type RepForm = {
  name: string;
  phone: string;
  area: string;
  vehicleReg: string;
  driverName: string;
  temporaryPassword: string;
};
const EMPTY: RepForm = {
  name: "",
  phone: "",
  area: "",
  vehicleReg: "",
  driverName: "",
  temporaryPassword: "",
};

/** Create (no `rep`) or edit a sales rep. Validation mirrors `createRepSchema` in backend/shared. */
export function RepFormDialog({
  open,
  onOpenChange,
  rep,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  rep?: Rep;
  onCreated?: (result: { user: Rep; temporaryPassword: string }) => void;
}) {
  const editing = Boolean(rep);
  const [form, setForm] = useState<RepForm>(EMPTY);
  const [submitted, setSubmitted] = useState(false);
  const [loadedFor, setLoadedFor] = useState<string | null>(null);

  // Reset the form whenever the dialog opens for a different rep (or for a new one).
  const key = open ? (rep?.id ?? "new") : null;
  if (key !== loadedFor) {
    setLoadedFor(key);
    setSubmitted(false);
    setForm(
      rep
        ? {
            name: rep.name,
            phone: rep.phone,
            area: rep.area ?? "",
            vehicleReg: rep.vehicleReg ?? "",
            driverName: rep.driverName ?? "",
            temporaryPassword: "",
          }
        : EMPTY
    );
  }

  const errors = {
    name:
      form.name.trim().length < 2
        ? "Enter the rep's full name"
        : form.name.trim().length > 100
          ? "Name is too long"
          : "",
    phone:
      form.phone.replace(/\D/g, "").length < 7 || form.phone.trim().length > 20
        ? "Enter a valid phone number"
        : "",
    temporaryPassword:
      !editing && form.temporaryPassword ? passwordProblem(form.temporaryPassword) : "",
  };

  const save = useAction(
    async () => {
      const fields = {
        name: form.name.trim(),
        phone: form.phone.trim(),
        area: form.area.trim(),
        vehicleReg: form.vehicleReg.trim(),
        driverName: form.driverName.trim(),
      };
      if (editing) return apiSend<Rep>("PATCH", `/users/${rep!.id}`, fields);
      const body = Object.fromEntries(
        Object.entries({ ...fields, temporaryPassword: form.temporaryPassword }).filter(
          ([, value]) => value
        )
      );
      return apiSend<{ user: Rep; temporaryPassword: string }>("POST", "/users", body);
    },
    {
      invalidate: ["reps", "dashboard"],
      success: editing ? "Rep details saved" : undefined,
      onSuccess: (result) => {
        onOpenChange(false);
        if (!editing) onCreated?.(result as { user: Rep; temporaryPassword: string });
      },
    }
  );

  const set = (field: keyof RepForm) => (event: React.ChangeEvent<HTMLInputElement>) =>
    setForm((current) => ({ ...current, [field]: event.target.value }));
  const show = (field: keyof typeof errors) => (submitted ? errors[field] || undefined : undefined);

  function submit(event: React.FormEvent) {
    event.preventDefault();
    setSubmitted(true);
    if (Object.values(errors).some(Boolean)) return;
    save.mutate(undefined);
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !save.isPending && onOpenChange(next)}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{editing ? `Edit ${rep!.name}` : "Add a sales rep"}</DialogTitle>
          <DialogDescription>
            {editing
              ? "Update the rep's contact and route details."
              : "The rep signs in to RichBake Go with this phone number and a temporary password."}
          </DialogDescription>
        </DialogHeader>
        <form id="rep-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate>
          <Field label="Full name" error={show("name")} className="sm:col-span-2">
            {(props) => (
              <Input
                {...props}
                placeholder="e.g. Chinedu Okafor"
                value={form.name}
                onChange={set("name")}
                maxLength={100}
                autoFocus
              />
            )}
          </Field>
          <Field label="Phone number" error={show("phone")}>
            {(props) => (
              <Input
                {...props}
                placeholder="e.g. 0801 234 5678"
                type="tel"
                value={form.phone}
                onChange={set("phone")}
                maxLength={20}
              />
            )}
          </Field>
          <Field label="Area">
            {(props) => (
              <Input
                {...props}
                value={form.area}
                onChange={set("area")}
                maxLength={100}
                placeholder="e.g. Ikeja"
              />
            )}
          </Field>
          <Field label="Vehicle reg.">
            {(props) => (
              <Input
                {...props}
                placeholder="e.g. LND 123 AB"
                value={form.vehicleReg}
                onChange={set("vehicleReg")}
                maxLength={30}
              />
            )}
          </Field>
          <Field label="Driver name">
            {(props) => (
              <Input
                {...props}
                placeholder="e.g. Musa Bello"
                value={form.driverName}
                onChange={set("driverName")}
                maxLength={100}
              />
            )}
          </Field>
          {!editing ? (
            <Field
              label="Temporary password (optional)"
              error={show("temporaryPassword")}
              hint="Leave empty to generate a secure one"
              className="sm:col-span-2"
            >
              {(props) => (
                <Input
                  {...props}
                  placeholder="Leave blank to create one automatically"
                  value={form.temporaryPassword}
                  onChange={set("temporaryPassword")}
                  autoComplete="off"
                />
              )}
            </Field>
          ) : null}
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={save.isPending}>
            Cancel
          </Button>
          <Button type="submit" form="rep-form" disabled={save.isPending}>
            {save.isPending ? <Loader2 className="animate-spin" /> : null}
            {editing ? "Save changes" : "Create rep"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Shows sign-in details once. The temporary password is not stored anywhere in the portal. */
export function CredentialsDialog({
  credentials,
  onClose,
}: {
  credentials: { name: string; phone: string; repCode?: string; password: string } | null;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const text = credentials
    ? `RichBake Go sign-in\nName: ${credentials.name}${credentials.repCode ? `\nRep code: ${credentials.repCode}` : ""}\nPhone: ${credentials.phone}\nTemporary password: ${credentials.password}`
    : "";
  return (
    <Dialog
      open={Boolean(credentials)}
      onOpenChange={(open) => !open && (setCopied(false), onClose())}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Share these sign-in details</DialogTitle>
          <DialogDescription>
            This password is shown only once. Share it privately; the rep must change it at first
            sign-in.
          </DialogDescription>
        </DialogHeader>
        {credentials ? (
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 rounded-xl bg-muted p-4 text-sm">
            {credentials.repCode ? (
              <>
                <dt className="text-muted-foreground">Rep code</dt>
                <dd className="font-semibold">{credentials.repCode}</dd>
              </>
            ) : null}
            <dt className="text-muted-foreground">Phone</dt>
            <dd className="font-semibold">{credentials.phone}</dd>
            <dt className="text-muted-foreground">Temporary password</dt>
            <dd className="font-mono text-base font-bold tracking-wider">{credentials.password}</dd>
          </dl>
        ) : null}
        <DialogFooter>
          <Button
            variant="outline"
            onClick={async () => {
              await navigator.clipboard.writeText(text);
              setCopied(true);
            }}
          >
            {copied ? <Check /> : <Copy />} {copied ? "Copied" : "Copy details"}
          </Button>
          <Button onClick={() => (setCopied(false), onClose())}>Done</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function generatePassword() {
  const letters = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz";
  const digits = "23456789";
  const all = letters + digits;
  const random = (max: number) => crypto.getRandomValues(new Uint32Array(1))[0] % max;
  const chars = Array.from({ length: 8 }, () => all[random(all.length)]);
  chars.push(letters[random(letters.length)], digits[random(digits.length)]);
  for (let index = chars.length - 1; index > 0; index--) {
    const swap = random(index + 1);
    [chars[index], chars[swap]] = [chars[swap], chars[index]];
  }
  return chars.join("");
}

export function ResetPasswordDialog({
  rep,
  open,
  onOpenChange,
  onReset,
}: {
  rep: Rep;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onReset: (password: string) => void;
}) {
  const [password, setPassword] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const problem = passwordProblem(password);
  const reset = useAction(
    (value: string) =>
      apiSend("POST", `/users/${rep.id}/reset-password`, { temporaryPassword: value }),
    {
      invalidate: ["reps"],
      onSuccess: () => {
        onOpenChange(false);
        onReset(password);
        setPassword("");
        setSubmitted(false);
      },
    }
  );

  return (
    <Dialog open={open} onOpenChange={(next) => !reset.isPending && onOpenChange(next)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Reset {rep.name}&apos;s password</DialogTitle>
          <DialogDescription>
            The rep is signed out on every device and must set a new password at the next sign-in.
          </DialogDescription>
        </DialogHeader>
        <form
          id="reset-form"
          className="grid gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            setSubmitted(true);
            if (!problem) reset.mutate(password);
          }}
          noValidate
        >
          <Field label="Temporary password" error={submitted ? problem || undefined : undefined}>
            {(props) => (
              <div className="flex gap-2">
                <Input
                  {...props}
                  placeholder="At least 8 characters, with a letter and a number"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  autoComplete="off"
                  className="font-mono"
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setPassword(generatePassword())}
                >
                  Generate
                </Button>
              </div>
            )}
          </Field>
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={reset.isPending}>
            Cancel
          </Button>
          <Button type="submit" form="reset-form" disabled={reset.isPending}>
            {reset.isPending ? <Loader2 className="animate-spin" /> : null}
            Reset password
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
