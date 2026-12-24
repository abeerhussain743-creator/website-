"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function MemberActions({
  memberId,
  role,
  status,
  canManage,
}: {
  memberId: string;
  role: string;
  status: string;
  canManage: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!canManage || role === "owner") return null;

  async function patch(payload: Record<string, string>) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/team/${memberId}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Update failed");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex items-center gap-2">
        <select
          disabled={busy}
          className="rounded-lg border border-line bg-white px-2 py-1 text-xs"
          value={role}
          onChange={(e) => patch({ role: e.target.value })}
        >
          <option value="admin">admin</option>
          <option value="member">member</option>
          <option value="viewer">viewer</option>
        </select>
        {status !== "invited" ? (
          <button
            type="button"
            disabled={busy}
            className="text-xs text-ink-muted hover:text-ink"
            onClick={() =>
              patch({ status: status === "disabled" ? "active" : "disabled" })
            }
          >
            {status === "disabled" ? "Reactivate" : "Disable"}
          </button>
        ) : null}
      </div>
      {error ? <span className="text-xs text-danger">{error}</span> : null}
    </div>
  );
}
