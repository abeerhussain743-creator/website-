"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Sparkles } from "lucide-react";
import { Badge, Button, Input, Textarea } from "@/components/ui";

const TONES = ["professional", "friendly", "concise"] as const;

export function ComposeForm({
  contacts,
}: {
  contacts: { id: string; email: string; name: string; company: string | null }[];
}) {
  const router = useRouter();
  const [toEmail, setToEmail] = useState(contacts[0]?.email || "");
  const [toName, setToName] = useState(contacts[0]?.name || "");
  const [company, setCompany] = useState(contacts[0]?.company || "");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [intent, setIntent] = useState(
    "Introduce Aether and suggest a short demo for their outbound team.",
  );
  const [tone, setTone] = useState<(typeof TONES)[number]>("professional");
  const [busy, setBusy] = useState<"draft" | "send" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sample, setSample] = useState(false);

  function onPickContact(email: string) {
    setToEmail(email);
    const c = contacts.find((x) => x.email === email);
    if (c) {
      setToName(c.name);
      setCompany(c.company || "");
    }
  }

  async function generate() {
    setBusy("draft");
    setError(null);
    try {
      const res = await fetch("/api/ai/draft", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          intent,
          tone,
          toEmail,
          toName,
          company: company || undefined,
          subject: subject || undefined,
          saveDraft: true,
        }),
      });
      const data = (await res.json()) as {
        subject?: string;
        body?: string;
        error?: string;
        sample?: boolean;
      };
      if (!res.ok) throw new Error(data.error || "Draft failed");
      if (data.subject) setSubject(data.subject);
      if (data.body) setBody(data.body);
      setSample(Boolean(data.sample));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Draft failed");
    } finally {
      setBusy(null);
    }
  }

  async function send() {
    if (!toEmail.trim() || !subject.trim() || !body.trim()) {
      setError("To, subject, and body are required");
      return;
    }
    setBusy("send");
    setError(null);
    try {
      const contact = contacts.find((c) => c.email === toEmail);
      const res = await fetch("/api/compose", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          toEmail,
          toName: toName || undefined,
          subject,
          body,
          contactId: contact?.id,
        }),
      });
      const data = (await res.json()) as { threadId?: string; error?: string };
      if (!res.ok) throw new Error(data.error || "Send failed");
      if (data.threadId) router.push(`/inbox/${data.threadId}`);
      else router.push("/inbox?folder=sent");
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Send failed");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="card-surface mx-auto max-w-2xl space-y-4 p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-xl font-semibold">New email</h2>
        {sample ? <Badge tone="ai">Sample AI</Badge> : null}
      </div>

      <div>
        <label className="mb-1 block text-xs font-medium text-ink-muted">To</label>
        {contacts.length ? (
          <select
            className="mb-2 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm"
            value={toEmail}
            onChange={(e) => onPickContact(e.target.value)}
          >
            {contacts.map((c) => (
              <option key={c.id} value={c.email}>
                {c.name} · {c.email}
              </option>
            ))}
          </select>
        ) : null}
        <Input
          type="email"
          required
          value={toEmail}
          onChange={(e) => {
            const email = e.target.value;
            setToEmail(email);
            const match = contacts.find(
              (c) => c.email.toLowerCase() === email.trim().toLowerCase(),
            );
            if (match) {
              setToName(match.name);
              setCompany(match.company || "");
            } else {
              setToName("");
              setCompany("");
            }
          }}
          placeholder="recipient@company.com"
        />
        <p className="mt-1 text-[11px] text-ink-faint">
          AI personalization uses the selected contact when the address matches;
          otherwise it uses the email alone.
        </p>
      </div>

      <Input
        placeholder="Subject"
        value={subject}
        onChange={(e) => setSubject(e.target.value)}
      />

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
        placeholder="AI intent"
      />

      <Textarea
        rows={10}
        value={body}
        onChange={(e) => setBody(e.target.value)}
        placeholder="Write your email…"
      />

      {error ? <p className="text-sm text-danger">{error}</p> : null}

      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="ai" disabled={busy !== null} onClick={generate}>
          <Sparkles className="h-4 w-4" />
          {busy === "draft" ? "Generating…" : "Generate with AI"}
        </Button>
        <Button type="button" disabled={busy !== null} onClick={send}>
          {busy === "send" ? "Sending…" : "Send"}
        </Button>
      </div>
    </div>
  );
}
