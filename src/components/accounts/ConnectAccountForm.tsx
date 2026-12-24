"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Button, Input } from "@/components/ui";

export function ConnectAccountForm({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [provider, setProvider] = useState<"gmail" | "outlook" | "smtp" | "demo">(
    "demo",
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/accounts", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, displayName, provider }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Connect failed");
      setEmail("");
      setDisplayName("");
      onClose();
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Connect failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-ink/40 p-4">
      <form
        onSubmit={onSubmit}
        className="card-surface w-full max-w-md space-y-3 p-5 shadow-lg"
      >
        <div className="flex items-center justify-between">
          <h3 className="font-display text-xl font-semibold">Connect account</h3>
          <Button type="button" variant="ghost" onClick={onClose}>
            Close
          </Button>
        </div>
        <Input
          required
          type="email"
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <Input
          required
          placeholder="Display name"
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
        />
        <select
          className="w-full rounded-xl border border-line bg-white px-3 py-2 text-sm"
          value={provider}
          onChange={(e) =>
            setProvider(e.target.value as typeof provider)
          }
        >
          <option value="demo">Demo</option>
          <option value="gmail">Gmail</option>
          <option value="outlook">Outlook</option>
          <option value="smtp">SMTP</option>
        </select>
        <p className="text-xs text-ink-muted">
          Demo mailboxes send inside this workspace. Gmail and Outlook labels are recorded
          now; provider sign-in is not connected yet.
        </p>
        {error ? <p className="text-sm text-danger">{error}</p> : null}
        <Button type="submit" disabled={busy} className="w-full">
          {busy ? "Connecting…" : "Connect"}
        </Button>
      </form>
    </div>
  );
}

export function ConnectAccountButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button type="button" onClick={() => setOpen(true)}>
        Connect account
      </Button>
      <ConnectAccountForm open={open} onClose={() => setOpen(false)} />
    </>
  );
}
