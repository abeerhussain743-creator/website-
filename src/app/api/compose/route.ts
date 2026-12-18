import { z } from "zod";
import { jsonError, jsonOk, logActivity, requireWorkspace } from "@/lib/auth";
import { createId } from "@/lib/ids";
import { sql } from "@/lib/db";
import { reserveRateLimit } from "@/lib/rate-limit";
import { isSuppressed, recordSend, sendingMailbox } from "@/lib/suppress";

export const dynamic = "force-dynamic";

const schema = z.object({
  toEmail: z.string().email(),
  toName: z.string().max(120).optional(),
  subject: z.string().min(1).max(300),
  body: z.string().min(1).max(20000),
  contactId: z.string().max(40).optional(),
});

export async function POST(request: Request) {
  const ctx = await requireWorkspace(request);
  if (ctx instanceof Response) return ctx;
  if (!["owner", "admin", "member"].includes(ctx.role)) {
    return jsonError("Forbidden", 403);
  }

  const limited = await reserveRateLimit({
    workspaceId: ctx.workspaceId,
    viewer: ctx.viewer,
    action: "compose_sent",
    limit: 30,
    windowSeconds: 60,
  });
  if (!limited.ok) {
    return jsonError(`Compose rate limit reached. Retry in ${limited.retryAfterSeconds}s.`, 429);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("Invalid JSON", 400);
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return jsonError("Invalid compose payload", 400);

  const toEmail = parsed.data.toEmail.toLowerCase();
  if (await isSuppressed(ctx.workspaceId, toEmail)) {
    return jsonError("This address is on the suppression list", 409);
  }

  let contactId = parsed.data.contactId ?? null;
  if (contactId) {
    const owned = await sql<{ id: string }>(
      `select id from contacts where id = $1 and workspace_id = $2`,
      [contactId, ctx.workspaceId],
    );
    if (!owned[0]) return jsonError("Contact not found", 404);
  } else {
    const existing = await sql<{ id: string }>(
      `select id from contacts where workspace_id = $1 and email = $2`,
      [ctx.workspaceId, toEmail],
    );
    contactId = existing[0]?.id ?? null;
  }

  const mailbox = await sendingMailbox(ctx.workspaceId);
  const fromEmail = mailbox?.email || "outreach@aether.demo";

  const threadId = createId();
  await sql(
    `insert into threads (id, workspace_id, contact_id, subject, status, priority, folder, unread, ai_summary, last_message_at)
     values ($1,$2,$3,$4,'open','normal','sent',false,null, now())`,
    [threadId, ctx.workspaceId, contactId, parsed.data.subject],
  );

  const messageId = createId();
  await sql(
    `insert into messages (id, thread_id, workspace_id, direction, from_email, from_name, to_email, body_text)
     values ($1,$2,$3,'outbound',$4,$5,$6,$7)`,
    [
      messageId,
      threadId,
      ctx.workspaceId,
      fromEmail,
      ctx.viewer.name,
      toEmail,
      parsed.data.body,
    ],
  );

  await sql(
    `insert into drafts (id, workspace_id, thread_id, to_email, subject, body, tone, ai_generated, status)
     values ($1,$2,$3,$4,$5,$6,'professional',false,'sent')`,
    [
      createId(),
      ctx.workspaceId,
      threadId,
      toEmail,
      parsed.data.subject,
      parsed.data.body,
    ],
  );

  await recordSend(mailbox?.id ?? null);
  await logActivity(ctx.workspaceId, ctx.viewer, "compose_sent", "thread", threadId, {
    from: fromEmail,
  });
  return jsonOk({ threadId, messageId, fromEmail }, 201);
}
