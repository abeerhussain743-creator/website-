"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Sparkles } from "lucide-react";
import { Badge, Button, Textarea } from "@/components/ui";

const TONES = ["professional", "friendly", "concise"] as const;

export function ReplyComposer({
  threadId,
  toEmail,
  toName,
  company,
  subject,
  defaultIntent = "Reply helpfully and move the conversation forward.",
}: {
  threadId: string;
  toEmail?: string;
  toName?: string;
  company?: string;
  subject?: string;
  defaultIntent?: string;
}) {
  const router = useRouter();
  const [body, setBody] = useState("");
  const [intent, setIntent] = useState(defaultIntent);
  const [tone, setTone] = useState<(typeof TONES)[number]>("professional");
  const [busy, setBusy] = useState<"draft" | "send" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sample, setSample] = useState(false);

  async function generate() {
    setBusy("draft");
    setError(null);
    try {
      const res = await fetch("/api/ai/draft", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          threadId,
          intent,
          tone,
          toName,
          company,
          subject,
          saveDraft: Boolean(toEmail),
          toEmail,
        }),
      });
      const data = (await res.json()) as {
        body?: string;
        error?: string;
        sample?: boolean;
      };
      if (!res.ok) throw new Error(data.error || "Draft failed");
      setBody(data.body || "");
      setSample(Boolean(data.sample));
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Draft failed");
    } finally {
      setBusy(null);
    }
  }

  async function send() {
    if (!body.trim()) {
      setError("Write a reply first");
      return;
    }
    setBusy("send");
    setError(null);
    try {
      const res = await fetch(`/api/inbox/${threadId}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ body, subject }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Send failed");
      setBody("");
      setSample(false);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Send failed");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="card-surface space-y-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-ink">Reply</h3>
        {sample ? <Badge tone="ai">Sample AI</Badge> : null}
      </div>

      <div className="flex flex-wrap gap-2">
        {TONES.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTone(t)}
            className={
              tone === t
                ? "rounded-lg bg-brand-soft px-2.5 py-1 text-xs font-medium capitalize text-brand"
                : "rounded-lg border border-line px-2.5 py-1 text-xs capitalize text-ink-muted hover:bg-slate-50"
            }
          >
            {t}
          </button>
        ))}
      </div>

      <Textarea
        rows={2}
        value={intent}
        onChange={(e) => setIntent(e.target.value)}
        placeholder="Intent for AI draft"
      />

      <Textarea
        rows={6}
        value={body}
        onChange={(e) => setBody(e.target.value)}
        placeholder="Write your reply…"
      />

      {error ? <p className="text-sm text-danger">{error}</p> : null}

      <div className="flex flex-wrap gap-2">
        <Button variant="ai" disabled={busy !== null} onClick={generate}>
          <Sparkles className="h-4 w-4" />
          {busy === "draft" ? "Generating…" : "Generate with AI"}
        </Button>
        <Button disabled={busy !== null} onClick={send}>
          {busy === "send" ? "Sending…" : "Send reply"}
        </Button>
      </div>
      <p className="text-[11px] text-ink-faint">
        Replies are saved to this workspace. Live Gmail or Outlook delivery needs provider OAuth.
      </p>
    </div>
  );
}
