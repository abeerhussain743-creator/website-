"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Input } from "@/components/ui";

export function CreateDealForm() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const dollars = Number(value || "0");
      const res = await fetch("/api/deals", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          title,
          valueCents: Number.isFinite(dollars) ? Math.round(dollars * 100) : 0,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Create failed");
      setTitle("");
      setValue("");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Create failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="card-surface flex flex-col gap-3 p-4 sm:flex-row sm:items-end">
      <div className="flex-1">
        <label className="mb-1 block text-xs font-medium text-ink-muted">Deal title</label>
        <Input required value={title} onChange={(e) => setTitle(e.target.value)} />
      </div>
      <div className="sm:w-40">
        <label className="mb-1 block text-xs font-medium text-ink-muted">Value (USD)</label>
        <Input type="number" min={0} value={value} onChange={(e) => setValue(e.target.value)} />
      </div>
      <Button type="submit" disabled={busy}>
        {busy ? "Adding…" : "Add deal"}
      </Button>
      {error ? <p className="text-sm text-danger sm:w-full">{error}</p> : null}
    </form>
  );
}
