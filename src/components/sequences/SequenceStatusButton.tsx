"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui";

export function SequenceStatusButton({
  sequenceId,
  status,
}: {
  sequenceId: string;
  status: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const next =
    status === "active" ? "paused" : status === "paused" || status === "draft" ? "active" : null;
  if (!next) return null;
  const nextStatus = next;

  async function toggle() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/sequences/${sequenceId}/status`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Update failed");
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Update failed");
    } finally {
      setBusy(false);
    }
  }

  const label =
    status === "draft" ? "Activate" : status === "paused" ? "Resume" : "Pause";

  return (
    <div className="flex flex-col items-end gap-1">
      <Button type="button" variant="secondary" disabled={busy} onClick={toggle}>
        {busy ? "…" : label}
      </Button>
      {error ? <span className="text-xs text-danger">{error}</span> : null}
    </div>
  );
}
