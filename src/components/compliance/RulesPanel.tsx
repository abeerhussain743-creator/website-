"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Badge, Button, Input } from "@/components/ui";

type Rule = {
  id: string;
  name: string;
  description: string | null;
  trigger_when: string;
  action: string;
  enabled: boolean;
};

export function RulesPanel({ rules }: { rules: Rule[] }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [triggerWhen, setTriggerWhen] = useState("");
  const [action, setAction] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/rules", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name, triggerWhen, action }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Create failed");
      setName("");
      setTriggerWhen("");
      setAction("");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Create failed");
    } finally {
      setBusy(false);
    }
  }

  async function toggle(id: string, enabled: boolean) {
    setError(null);
    try {
      const res = await fetch(`/api/rules/${id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ enabled }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Update failed");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed");
    }
  }

  return (
    <section className="card-surface p-5">
      <h2 className="mb-4 font-display text-xl font-semibold">Automation rules</h2>
      <form onSubmit={create} className="mb-4 grid gap-2 sm:grid-cols-4">
        <Input required placeholder="Rule name" value={name} onChange={(e) => setName(e.target.value)} />
        <Input
          required
          placeholder="When"
          value={triggerWhen}
          onChange={(e) => setTriggerWhen(e.target.value)}
        />
        <Input
          required
          placeholder="Then"
          value={action}
          onChange={(e) => setAction(e.target.value)}
        />
        <Button type="submit" disabled={busy}>
          {busy ? "Saving…" : "Add rule"}
        </Button>
      </form>
      {error ? <p className="mb-3 text-sm text-danger">{error}</p> : null}
      {rules.length === 0 ? (
        <p className="text-sm text-ink-muted">No rules yet.</p>
      ) : (
        <ul className="divide-y divide-line">
          {rules.map((rule) => (
            <li key={rule.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-medium">{rule.name}</span>
                  <Badge tone={rule.enabled ? "success" : "neutral"}>
                    {rule.enabled ? "on" : "off"}
                  </Badge>
                </div>
                <div className="text-xs text-ink-muted">
                  When {rule.trigger_when} → {rule.action}
                </div>
              </div>
              <Button
                type="button"
                variant="secondary"
                onClick={() => toggle(rule.id, !rule.enabled)}
              >
                {rule.enabled ? "Disable" : "Enable"}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
