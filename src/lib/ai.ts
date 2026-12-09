type DraftInput = {
  toName?: string;
  company?: string;
  subject?: string;
  intent: string;
  tone?: string;
  threadContext?: string;
};

export async function generateEmailDraft(input: DraftInput): Promise<{
  subject: string;
  body: string;
  provider: "openai" | "sample";
}> {
  const tone = input.tone || "professional";
  const apiKey = process.env.OPENAI_API_KEY?.trim();

  if (apiKey) {
    try {
      const prompt = `Write a concise B2B email.
Tone: ${tone}
Recipient: ${input.toName || "there"} at ${input.company || "their company"}
Subject context: ${input.subject || "follow up"}
Intent: ${input.intent}
Thread context: ${input.threadContext || "none"}
Return JSON with keys subject and body. No markdown.`;

      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          authorization: `Bearer ${apiKey}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          temperature: 0.5,
          messages: [
            {
              role: "system",
              content:
                "You are an expert B2B email writer for a sales engagement product called Aether. Keep emails under 120 words.",
            },
            { role: "user", content: prompt },
          ],
          response_format: { type: "json_object" },
        }),
      });

      if (res.ok) {
        const data = (await res.json()) as {
          choices?: { message?: { content?: string } }[];
        };
        const raw = data.choices?.[0]?.message?.content || "{}";
        const parsed = JSON.parse(raw) as { subject?: string; body?: string };
        if (parsed.subject && parsed.body) {
          return { subject: parsed.subject, body: parsed.body, provider: "openai" };
        }
      }
    } catch {
      // Fall through to sample draft — never leak key or raw errors to client.
    }
  }

  const name = input.toName || "there";
  const company = input.company || "your team";
  const subject =
    input.subject?.startsWith("Re:")
      ? input.subject
      : `Quick idea for ${company}`;

  const bodies: Record<string, string> = {
    professional: `Hi ${name},\n\n${input.intent}\n\nHappy to share a short brief tailored to ${company} — or we can jump on a 15-minute call this week.\n\nBest,`,
    friendly: `Hey ${name},\n\n${input.intent}\n\nFigured it might be useful for ${company}. Want me to send a quick example?\n\nCheers,`,
    concise: `${name} — ${input.intent}\n\nOpen to a brief walkthrough for ${company}?`,
  };

  return {
    subject,
    body: bodies[tone] || bodies.professional,
    provider: "sample",
  };
}

export function summarizeThread(messages: { direction: string; body_text: string; from_name?: string | null }[]) {
  if (!messages.length) return "No messages yet.";
  const last = messages[messages.length - 1];
  const who = last.from_name || (last.direction === "inbound" ? "Contact" : "You");
  const snippet = last.body_text.replace(/\s+/g, " ").slice(0, 140);
  return `${who} most recently: ${snippet}${last.body_text.length > 140 ? "…" : ""}`;
}
