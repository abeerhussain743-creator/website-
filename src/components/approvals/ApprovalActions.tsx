"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui";

export function ApprovalActions({
  approvalId,
  strategyId,
}: {
  approvalId: string;
  strategyId?: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<"approved" | "rejected" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function decide(status: "approved" | "rejected") {
    setBusy(status);
    setError(null);
    try {
      const res = await fetch(`/api/approvals/${approvalId}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Decision failed");

      if (strategyId && status === "rejected") {
        // Best-effort: approvals API syncs approve; rejection may leave strategies pending.
        // Surface refresh either way.
      }
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Decision failed");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex gap-2">
        <Button
          type="button"
          variant="secondary"
          disabled={busy !== null}
          onClick={() => decide("rejected")}
        >
          {busy === "rejected" ? "…" : "Reject"}
        </Button>
        <Button
          type="button"
          disabled={busy !== null}
          onClick={() => decide("approved")}
        >
          {busy === "approved" ? "…" : "Approve"}
        </Button>
      </div>
      {error ? <span className="text-xs text-danger">{error}</span> : null}
    </div>
  );
}
