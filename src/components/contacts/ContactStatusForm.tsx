"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui";

const STATUSES = ["active", "unsubscribed", "bounced", "suppressed"] as const;

export function ContactStatusForm({
  contactId,
  status,
  leadScore,
}: {
  contactId: string;
  status: string;
  leadScore: number;
}) {
  const router = useRouter();
  const [nextStatus, setNextStatus] = useState(status);
  const [score, setScore] = useState(String(leadScore));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setSaved(false);
    try {
      const res = await fetch(`/api/contacts/${contactId}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          status: nextStatus,
          leadScore: Number(score),
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Save failed");
      setSaved(true);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="mt-4 space-y-2">
      <label className="block text-xs font-medium text-ink-muted">Status</label>
      <select
        className="w-full rounded-xl border border-line bg-white px-3 py-2 text-sm"
        value={nextStatus}
        onChange={(e) => setNextStatus(e.target.value)}
      >
        {STATUSES.map((s) => (
          <option key={s} value={s}>
            {s}
          </option>
        ))}
      </select>
      <label className="block text-xs font-medium text-ink-muted">Lead score</label>
      <input
        className="w-full rounded-xl border border-line bg-white px-3 py-2 text-sm"
        type="number"
        min={0}
        max={100}
        value={score}
        onChange={(e) => setScore(e.target.value)}
      />
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      {saved ? <p className="text-sm text-success">Contact updated</p> : null}
      <Button type="submit" disabled={busy}>
        {busy ? "Saving…" : "Save contact"}
      </Button>
    </form>
  );
}
