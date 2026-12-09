"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Input } from "@/components/ui";

export function SettingsForm({
  initial,
}: {
  initial: {
    workspaceName: string;
    industry: string | null;
    timezone: string;
    sendingWindowStart: number;
    sendingWindowEnd: number;
    trackOpens: boolean;
    trackClicks: boolean;
    unsubscribeFooter: boolean;
  };
}) {
  const router = useRouter();
  const [workspaceName, setWorkspaceName] = useState(initial.workspaceName);
  const [industry, setIndustry] = useState(initial.industry || "");
  const [timezone, setTimezone] = useState(initial.timezone);
  const [start, setStart] = useState(String(initial.sendingWindowStart));
  const [end, setEnd] = useState(String(initial.sendingWindowEnd));
  const [trackOpens, setTrackOpens] = useState(initial.trackOpens);
  const [trackClicks, setTrackClicks] = useState(initial.trackClicks);
  const [unsubscribeFooter, setUnsubscribeFooter] = useState(initial.unsubscribeFooter);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setSaved(false);
    try {
      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          workspaceName,
          industry: industry || undefined,
          timezone,
          sendingWindowStart: Number(start),
          sendingWindowEnd: Number(end),
          trackOpens,
          trackClicks,
          unsubscribeFooter,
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
    <form onSubmit={onSubmit} className="card-surface max-w-xl space-y-4 p-5">
      <div>
        <label className="mb-1 block text-xs font-medium text-ink-muted">Workspace name</label>
        <Input value={workspaceName} onChange={(e) => setWorkspaceName(e.target.value)} required />
      </div>
      <div>
        <label className="mb-1 block text-xs font-medium text-ink-muted">Industry</label>
        <Input value={industry} onChange={(e) => setIndustry(e.target.value)} />
      </div>
      <div>
        <label className="mb-1 block text-xs font-medium text-ink-muted">Timezone</label>
        <Input value={timezone} onChange={(e) => setTimezone(e.target.value)} required />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="mb-1 block text-xs font-medium text-ink-muted">Send window start</label>
          <Input type="number" min={0} max={23} value={start} onChange={(e) => setStart(e.target.value)} />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-ink-muted">Send window end</label>
          <Input type="number" min={0} max={23} value={end} onChange={(e) => setEnd(e.target.value)} />
        </div>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={trackOpens} onChange={(e) => setTrackOpens(e.target.checked)} />
        Track opens
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={trackClicks} onChange={(e) => setTrackClicks(e.target.checked)} />
        Track clicks
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={unsubscribeFooter}
          onChange={(e) => setUnsubscribeFooter(e.target.checked)}
        />
        Include unsubscribe footer
      </label>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      {saved ? <p className="text-sm text-success">Settings saved</p> : null}
      <Button type="submit" disabled={busy}>
        {busy ? "Saving…" : "Save settings"}
      </Button>
    </form>
  );
}
