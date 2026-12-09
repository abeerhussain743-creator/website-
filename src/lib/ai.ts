type DraftInput = {
  toName?: string;
  company?: string;
  subject?: string;
  intent: string;
  tone?: string;
  threadContext?: string;
};

function sanitizeForModel(raw: string, maxChars = 900): string {
  return raw
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[email]")
    .replace(/\+?\d[\d\s().-]{7,}\d/g, "[phone]")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxChars);
}

export async function generateEmailDraft(input: DraftInput): Promise<{
  subject: string;
  body: string;
  provider: "openai" | "sample";
}> {
  const tone = input.tone || "professional";
  const apiKey = process.env.OPENAI_API_KEY?.trim();

  if (apiKey) {
    try {
      // Privacy: never forward raw thread bodies to OpenAI. Only redacted
      // labels + user intent leave this process.
      const safeIntent = sanitizeForModel(input.intent, 500);
      const safeName = sanitizeForModel(input.toName || "there", 80);
      const safeCompany = sanitizeForModel(input.company || "their company", 80);
      const safeSubject = sanitizeForModel(input.subject || "follow up", 160);
      const hasThread = Boolean(input.threadContext?.trim());

      const prompt = `Write a concise B2B email.
Tone: ${tone}
Recipient first name / company labels only: ${safeName} / ${safeCompany}
Subject context: ${safeSubject}
Intent: ${safeIntent}
Thread available (contents not shared): ${hasThread ? "yes" : "no"}
Return JSON with keys subject and body. No markdown. Do not invent personal data.`;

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
                "You are an expert B2B email writer for a sales engagement product called Aether. Keep emails under 120 words. Never request or echo secrets.",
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

  const intent = input.intent.trim().replace(/\s+/g, " ");
  const isReply =
    /reply|respond|follow.?up|answer/i.test(intent) ||
    Boolean(input.subject?.startsWith("Re:"));
  const asksMeeting = /call|meeting|intro|walkthrough|demo/i.test(intent);

  const angle = asksMeeting
    ? `Would a short intro call help ${company} evaluate whether this is worth a deeper look?`
    : isReply
      ? `Thanks for the note — happy to keep this moving for ${company} with a clear next step.`
      : `I have been following what ${company} is building and thought a concise point of view might be useful.`;

  const bodies: Record<string, string> = {
    professional: `Hi ${name},\n\n${angle}\n\nI can send a one-page brief tailored to your pipeline, or we can take 15 minutes this week.\n\nBest,`,
    friendly: `Hey ${name},\n\n${angle}\n\nIf useful, I can share a quick example from a similar team — no pressure either way.\n\nCheers,`,
    concise: `Hi ${name} — ${angle} Open to a brief chat this week?`,
  };

  return {
    subject,
    body: bodies[tone] || bodies.professional,
    provider: "sample",
  };
}

export function summarizeThread(
  messages: { direction: string; body_text: string; from_name?: string | null }[],
) {
  if (!messages.length) return "No messages yet.";
  const last = messages[messages.length - 1];
  const who =
    last.from_name || (last.direction === "inbound" ? "Contact" : "You");
  const snippet = last.body_text.replace(/\s+/g, " ").slice(0, 140);
  return `${who} most recently: ${snippet}${last.body_text.length > 140 ? "…" : ""}`;
}
