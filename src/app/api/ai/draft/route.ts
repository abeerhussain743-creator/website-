import { z } from "zod";
import { jsonError, jsonOk, logActivity, requireWorkspace } from "@/lib/auth";
import { generateEmailDraft } from "@/lib/ai";
import { createId } from "@/lib/ids";
import { sql } from "@/lib/db";
import { assertRateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

const schema = z.object({
  intent: z.string().min(3).max(2000),
  tone: z.enum(["professional", "friendly", "concise"]).optional(),
  toEmail: z.string().email().optional(),
  toName: z.string().max(120).optional(),
  company: z.string().max(120).optional(),
  subject: z.string().max(300).optional(),
  threadId: z.string().max(40).optional(),
  saveDraft: z.boolean().optional(),
});

export async function POST(request: Request) {
  const ctx = await requireWorkspace(request);
  if (ctx instanceof Response) return ctx;
  if (!["owner", "admin", "member"].includes(ctx.role)) {
    return jsonError("Viewers cannot generate AI drafts", 403);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("Invalid JSON", 400);
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) return jsonError("Invalid draft request", 400);

  const limited = await assertRateLimit({
    workspaceId: ctx.workspaceId,
    actorSub: ctx.viewer.sub,
    action: "ai_draft_generated",
    limit: 20,
    windowSeconds: 60,
  });
  if (!limited.ok) {
    return jsonError(
      `AI draft rate limit reached. Try again in ${limited.retryAfterSeconds}s.`,
      429,
    );
  }

  // Reserve the rate-limit slot before any model work so concurrent requests cannot stampede.
  const draftId = createId();
  await logActivity(
    ctx.workspaceId,
    ctx.viewer,
    "ai_draft_generated",
    "draft",
    draftId,
    { phase: "started" },
  );

  let threadContext = "";
  if (parsed.data.threadId) {
    const owned = await sql<{ id: string }>(
      `select id from threads where id = $1 and workspace_id = $2`,
      [parsed.data.threadId, ctx.workspaceId],
    );
    if (!owned[0]) return jsonError("Thread not found", 404);
    const msgs = await sql<{ body_text: string; direction: string }>(
      `select body_text, direction from messages where thread_id = $1 order by sent_at desc limit 5`,
      [parsed.data.threadId],
    );
    // Truncate before any model call; further redaction happens in generateEmailDraft.
    threadContext = msgs
      .map((m) => `${m.direction}: ${m.body_text.slice(0, 280)}`)
      .join("\n---\n");
  }

  const draft = await generateEmailDraft({
    intent: parsed.data.intent,
    tone: parsed.data.tone,
    toName: parsed.data.toName,
    company: parsed.data.company,
    subject: parsed.data.subject,
    threadContext,
  });

  let savedDraftId: string | null = null;
  if (parsed.data.saveDraft && parsed.data.toEmail) {
    savedDraftId = draftId;
    await sql(
      `insert into drafts (id, workspace_id, thread_id, to_email, subject, body, tone, ai_generated, status)
       values ($1,$2,$3,$4,$5,$6,$7,true,'draft')`,
      [
        savedDraftId,
        ctx.workspaceId,
        parsed.data.threadId ?? null,
        parsed.data.toEmail,
        draft.subject,
        draft.body,
        parsed.data.tone || "professional",
      ],
    );
  }

  return jsonOk({
    ...draft,
    draftId: savedDraftId,
    sample: draft.provider === "sample",
  });
}
