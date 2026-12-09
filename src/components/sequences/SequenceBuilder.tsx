"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Input, Textarea } from "@/components/ui";

type Step = {
  stepType: "email" | "wait" | "condition" | "task";
  subject?: string;
  body?: string;
  waitDays?: number;
};

const emptyEmail = (): Step => ({
  stepType: "email",
  subject: "",
  body: "",
});

export function SequenceBuilder({
  campaigns,
}: {
  campaigns: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [campaignId, setCampaignId] = useState("");
  const [steps, setSteps] = useState<Step[]>([emptyEmail()]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function updateStep(index: number, patch: Partial<Step>) {
    setSteps((prev) => prev.map((s, i) => (i === index ? { ...s, ...patch } : s)));
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/sequences", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name,
          campaignId: campaignId || undefined,
          steps: steps.map((s) => ({
            stepType: s.stepType,
            subject: s.subject || undefined,
            body: s.body || undefined,
            waitDays: s.stepType === "wait" ? Number(s.waitDays || 1) : undefined,
          })),
        }),
      });
      const data = (await res.json()) as { id?: string; error?: string };
      if (!res.ok) throw new Error(data.error || "Create failed");
      router.push("/sequences");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Create failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="card-surface space-y-3 p-4">
        <Input
          required
          placeholder="Sequence name"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <select
          className="w-full rounded-xl border border-line bg-white px-3 py-2 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
          value={campaignId}
          onChange={(e) => setCampaignId(e.target.value)}
        >
          <option value="">No linked campaign</option>
          {campaigns.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-3">
        {steps.map((step, index) => (
          <div key={index} className="card-surface space-y-3 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-semibold">Step {index + 1}</span>
              <select
                className="rounded-xl border border-line bg-white px-3 py-1.5 text-sm"
                value={step.stepType}
                onChange={(e) =>
                  updateStep(index, {
                    stepType: e.target.value as Step["stepType"],
                  })
                }
              >
                <option value="email">Email</option>
                <option value="wait">Wait</option>
                <option value="task">Task</option>
                <option value="condition">Condition</option>
              </select>
            </div>
            {step.stepType === "wait" ? (
              <Input
                type="number"
                min={1}
                max={60}
                value={step.waitDays ?? 2}
                onChange={(e) => updateStep(index, { waitDays: Number(e.target.value) })}
                placeholder="Wait days"
              />
            ) : (
              <>
                <Input
                  placeholder="Subject"
                  value={step.subject || ""}
                  onChange={(e) => updateStep(index, { subject: e.target.value })}
                />
                <Textarea
                  rows={4}
                  placeholder="Body"
                  value={step.body || ""}
                  onChange={(e) => updateStep(index, { body: e.target.value })}
                />
              </>
            )}
            {steps.length > 1 ? (
              <Button
                type="button"
                variant="ghost"
                onClick={() => setSteps((prev) => prev.filter((_, i) => i !== index))}
              >
                Remove step
              </Button>
            ) : null}
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="secondary"
          onClick={() => setSteps((prev) => [...prev, emptyEmail()])}
        >
          Add step
        </Button>
        <Button
          type="button"
          variant="secondary"
          onClick={() =>
            setSteps((prev) => [...prev, { stepType: "wait", waitDays: 2 }])
          }
        >
          Add wait
        </Button>
        <Button type="submit" disabled={busy}>
          {busy ? "Saving…" : "Create sequence"}
        </Button>
      </div>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
    </form>
  );
}
