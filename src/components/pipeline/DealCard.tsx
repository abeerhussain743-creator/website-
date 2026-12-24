"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui";
import { money } from "@/lib/format";

export function DealCard({
  deal,
  stages,
}: {
  deal: {
    id: string;
    title: string;
    value_cents: number;
    probability: number;
    owner_name: string | null;
    contact_name: string | null;
    company: string | null;
    stage_id: string;
  };
  stages: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const idx = stages.findIndex((s) => s.id === deal.stage_id);
  const prev = idx > 0 ? stages[idx - 1] : null;
  const next = idx >= 0 && idx < stages.length - 1 ? stages[idx + 1] : null;

  async function move(stageId: string) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/deals/${deal.id}/stage`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ stageId }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Move failed");
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Move failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-xl border border-line bg-white p-3 shadow-sm">
      <div className="text-sm font-semibold text-ink">{deal.title}</div>
      <div className="mt-1 text-xs text-ink-muted">
        {(deal.contact_name || "").trim() || "No contact"}
        {deal.company ? ` · ${deal.company}` : ""}
      </div>
      <div className="mt-2 flex items-baseline justify-between">
        <span className="font-display text-lg font-semibold text-brand">
          {money(deal.value_cents)}
        </span>
        <span className="text-xs text-ink-faint">{deal.probability}%</span>
      </div>
      {deal.owner_name ? (
        <div className="mt-1 text-[11px] text-ink-faint">Owner · {deal.owner_name}</div>
      ) : null}
      <div className="mt-3 flex gap-1">
        <Button
          type="button"
          variant="ghost"
          className="flex-1 px-2 py-1 text-xs"
          disabled={!prev || busy}
          onClick={() => prev && move(prev.id)}
        >
          ← {prev?.name || "—"}
        </Button>
        <Button
          type="button"
          variant="secondary"
          className="flex-1 px-2 py-1 text-xs"
          disabled={!next || busy}
          onClick={() => next && move(next.id)}
        >
          {next?.name || "—"} →
        </Button>
      </div>
      {error ? <p className="mt-1 text-xs text-danger">{error}</p> : null}
    </div>
  );
}
