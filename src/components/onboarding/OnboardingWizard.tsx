"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Input } from "@/components/ui";

const STEPS = [
  {
    title: "Name your workspace",
    description: "This appears across campaigns, inbox, and team invites.",
  },
  {
    title: "Industry & size",
    description: "Helps Aether tune sample sequences and persona defaults.",
  },
  {
    title: "You’re ready",
    description: "Jump into the executive dashboard to explore the demo data.",
  },
] as const;

export function OnboardingWizard({
  initialName,
  initialIndustry,
  initialStep,
}: {
  initialName: string;
  initialIndustry: string | null;
  initialStep: number;
}) {
  const router = useRouter();
  const [step, setStep] = useState(Math.min(Math.max(initialStep, 0), 2));
  const [name, setName] = useState(initialName);
  const [industry, setIndustry] = useState(initialIndustry || "SaaS");
  const [companySize, setCompanySize] = useState("51-200");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(nextStep: number, finish = false) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/onboarding", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name,
          industry,
          companySize,
          onboardingStep: finish ? 6 : nextStep,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Save failed");
      if (finish) {
        router.push("/dashboard");
        router.refresh();
        return;
      }
      setStep(nextStep);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setBusy(false);
    }
  }

  const meta = STEPS[step];

  return (
    <div className="mx-auto w-full max-w-lg">
      <div className="mb-8 flex items-center gap-2">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand text-sm font-bold text-white">
          Ae
        </span>
        <div>
          <div className="font-display text-xl font-semibold">Aether</div>
          <div className="text-xs text-ink-faint">Workspace setup</div>
        </div>
      </div>

      <div className="mb-6 flex gap-2">
        {STEPS.map((_, i) => (
          <div
            key={i}
            className={
              i <= step
                ? "h-1.5 flex-1 rounded-full bg-brand"
                : "h-1.5 flex-1 rounded-full bg-line"
            }
          />
        ))}
      </div>

      <div className="card-surface fade-up space-y-4 p-6">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight">{meta.title}</h1>
          <p className="mt-2 text-sm text-ink-muted">{meta.description}</p>
        </div>

        {step === 0 ? (
          <Input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Workspace name"
          />
        ) : null}

        {step === 1 ? (
          <div className="space-y-3">
            <Input
              value={industry}
              onChange={(e) => setIndustry(e.target.value)}
              placeholder="Industry"
            />
            <select
              className="w-full rounded-xl border border-line bg-white px-3 py-2 text-sm"
              value={companySize}
              onChange={(e) => setCompanySize(e.target.value)}
            >
              <option value="1-10">1-10</option>
              <option value="11-50">11-50</option>
              <option value="51-200">51-200</option>
              <option value="201-1000">201-1000</option>
              <option value="1000+">1000+</option>
            </select>
          </div>
        ) : null}

        {step === 2 ? (
          <ul className="space-y-2 text-sm text-ink-muted">
            <li>Demo contacts, campaigns, and inbox are ready.</li>
            <li>Connect real mailboxes anytime under Accounts.</li>
            <li>Approve AI strategies before they change sequences.</li>
          </ul>
        ) : null}

        {error ? <p className="text-sm text-danger">{error}</p> : null}

        <div className="flex flex-wrap gap-2 pt-2">
          {step > 0 ? (
            <Button
              type="button"
              variant="secondary"
              disabled={busy}
              onClick={() => setStep((s) => s - 1)}
            >
              Back
            </Button>
          ) : null}
          {step < 2 ? (
            <Button
              type="button"
              disabled={busy || (step === 0 && name.trim().length < 2)}
              onClick={() => save(step + 1)}
            >
              {busy ? "Saving…" : "Continue"}
            </Button>
          ) : (
            <Button type="button" disabled={busy} onClick={() => save(6, true)}>
              {busy ? "Finishing…" : "Go to dashboard"}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
