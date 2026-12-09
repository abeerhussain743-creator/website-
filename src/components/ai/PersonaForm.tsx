"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Input, Textarea } from "@/components/ui";

export function PersonaForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [voice, setVoice] = useState("");
  const [sampleOutput, setSampleOutput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/ai/personas", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name,
          voice,
          sampleOutput: sampleOutput || undefined,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Create failed");
      setName("");
      setVoice("");
      setSampleOutput("");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Create failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="card-surface space-y-3 p-4">
      <h3 className="text-sm font-semibold">Create persona</h3>
      <Input
        required
        placeholder="Name"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <Textarea
        required
        rows={3}
        placeholder="Voice guidance"
        value={voice}
        onChange={(e) => setVoice(e.target.value)}
      />
      <Textarea
        rows={3}
        placeholder="Sample output (optional)"
        value={sampleOutput}
        onChange={(e) => setSampleOutput(e.target.value)}
      />
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      <Button type="submit" variant="ai" disabled={busy}>
        {busy ? "Saving…" : "Save persona"}
      </Button>
    </form>
  );
}
