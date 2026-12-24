"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui";

export function ThreadActions({
  threadId,
  folder,
  status,
}: {
  threadId: string;
  folder: string;
  status: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function update(payload: Record<string, string | boolean>, key: string) {
    setBusy(key);
    setError(null);
    try {
      const res = await fetch(`/api/inbox/${threadId}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Update failed");
      router.refresh();
      if (payload.folder && payload.folder !== "sent") {
        router.push(`/inbox?folder=${payload.folder}`);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Update failed");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex flex-wrap justify-end gap-2">
        {folder !== "later" ? (
          <Button
            type="button"
            variant="secondary"
            disabled={busy !== null}
            onClick={() => update({ folder: "later", status: "snoozed" }, "snooze")}
          >
            {busy === "snooze" ? "…" : "Snooze"}
          </Button>
        ) : (
          <Button
            type="button"
            variant="secondary"
            disabled={busy !== null}
            onClick={() => update({ folder: "inbox", status: "open" }, "reopen")}
          >
            {busy === "reopen" ? "…" : "Move to inbox"}
          </Button>
        )}
        {status !== "archived" ? (
          <Button
            type="button"
            variant="ghost"
            disabled={busy !== null}
            onClick={() => update({ status: "archived", folder: "receipts" }, "archive")}
          >
            {busy === "archive" ? "…" : "Archive"}
          </Button>
        ) : (
          <Button
            type="button"
            variant="ghost"
            disabled={busy !== null}
            onClick={() => update({ status: "open", folder: "inbox" }, "unarchive")}
          >
            {busy === "unarchive" ? "…" : "Unarchive"}
          </Button>
        )}
      </div>
      {error ? <span className="text-xs text-danger">{error}</span> : null}
    </div>
  );
}
