import { z } from "zod";
import { jsonError, jsonOk, logActivity, requireWorkspace } from "@/lib/auth";
import { createId } from "@/lib/ids";
import { sql } from "@/lib/db";
import { reserveRateLimit } from "@/lib/rate-limit";
import { isSuppressed, recordSend, sendingMailbox } from "@/lib/suppress";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const ctx = await requireWorkspace(request);
  if (ctx instanceof Response) return ctx;
  const { id } = await context.params;

  const threads = await sql(
    `select t.*, c.email as contact_email, c.first_name, c.last_name, c.company
     from threads t
     left join contacts c on c.id = t.contact_id
     where t.id = $1 and t.workspace_id = $2`,
    [id, ctx.workspaceId],
  );
  if (!threads[0]) return jsonError("Thread not found", 404);

  await sql(
    `update threads set unread = false where id = $1 and workspace_id = $2`,
    [id, ctx.workspaceId],
  );

  const messages = await sql(
    `select * from messages where thread_id = $1 and workspace_id = $2 order by sent_at asc`,
    [id, ctx.workspaceId],
  );

  return jsonOk({ thread: threads[0], messages });
}

const replySchema = z.object({
  body: z.string().min(1).max(20000),
  subject: z.string().max(300).optional(),
});

const folderSchema = z.object({
  folder: z.enum(["inbox", "later", "newsletters", "receipts", "sent"]).optional(),
  status: z.enum(["open", "snoozed", "closed", "archived"]).optional(),
  unread: z.boolean().optional(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const ctx = await requireWorkspace(request);
  if (ctx instanceof Response) return ctx;
  if (!["owner", "admin", "member"].includes(ctx.role)) {
    return jsonError("Forbidden", 403);
  }

  const limited = await reserveRateLimit({
    workspaceId: ctx.workspaceId,
    viewer: ctx.viewer,
    action: "reply_sent",
    limit: 40,
    windowSeconds: 60,
  });
  if (!limited.ok) {
    return jsonError(`Reply rate limit reached. Retry in ${limited.retryAfterSeconds}s.`, 429);
  }

  const { id } = await context.params;
  const threads = await sql<{
    id: string;
    contact_id: string | null;
  }>(`select id, contact_id from threads where id = $1 and workspace_id = $2`, [
    id,
    ctx.workspaceId,
  ]);
  if (!threads[0]) return jsonError("Thread not found", 404);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("Invalid JSON", 400);
  }
  const parsed = replySchema.safeParse(body);
  if (!parsed.success) return jsonError("Invalid reply", 400);

  let toEmail = "contact@example.com";
  if (threads[0].contact_id) {
    const contact = await sql<{ email: string }>(
      `select email from contacts where id = $1 and workspace_id = $2`,
      [threads[0].contact_id, ctx.workspaceId],
    );
    if (contact[0]) toEmail = contact[0].email;
  }

  if (await isSuppressed(ctx.workspaceId, toEmail)) {
    return jsonError("This address is on the suppression list", 409);
  }

  const mailbox = await sendingMailbox(ctx.workspaceId);
  const fromEmail = mailbox?.email || "outreach@aether.demo";

  const messageId = createId();
  await sql(
    `insert into messages (id, thread_id, workspace_id, direction, from_email, from_name, to_email, body_text)
     values ($1,$2,$3,'outbound',$4,$5,$6,$7)`,
    [messageId, id, ctx.workspaceId, fromEmail, ctx.viewer.name, toEmail, parsed.data.body],
  );
  await sql(
    `update threads set folder = 'sent', unread = false, last_message_at = now(), status = 'open'
     where id = $1 and workspace_id = $2`,
    [id, ctx.workspaceId],
  );
  await recordSend(mailbox?.id ?? null);
  await logActivity(ctx.workspaceId, ctx.viewer, "reply_sent", "thread", id);
  return jsonOk({ messageId }, 201);
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const ctx = await requireWorkspace(request);
  if (ctx instanceof Response) return ctx;
  if (!["owner", "admin", "member"].includes(ctx.role)) {
    return jsonError("Forbidden", 403);
  }

  const limited = await reserveRateLimit({
    workspaceId: ctx.workspaceId,
    viewer: ctx.viewer,
    action: "thread_updated",
    limit: 60,
    windowSeconds: 60,
  });
  if (!limited.ok) {
    return jsonError(`Thread update rate limit reached. Retry in ${limited.retryAfterSeconds}s.`, 429);
  }

  const { id } = await context.params;
  const existing = await sql<{ id: string }>(
    `select id from threads where id = $1 and workspace_id = $2`,
    [id, ctx.workspaceId],
  );
  if (!existing[0]) return jsonError("Thread not found", 404);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("Invalid JSON", 400);
  }
  const parsed = folderSchema.safeParse(body);
  if (!parsed.success) return jsonError("Invalid thread update", 400);
  if (
    parsed.data.folder === undefined &&
    parsed.data.status === undefined &&
    parsed.data.unread === undefined
  ) {
    return jsonError("Nothing to update", 400);
  }

  await sql(
    `update threads set
       folder = coalesce($1, folder),
       status = coalesce($2, status),
       unread = coalesce($3, unread)
     where id = $4 and workspace_id = $5`,
    [
      parsed.data.folder ?? null,
      parsed.data.status ?? null,
      parsed.data.unread ?? null,
      id,
      ctx.workspaceId,
    ],
  );
  await logActivity(ctx.workspaceId, ctx.viewer, "thread_updated", "thread", id, parsed.data);
  return jsonOk({ id, ...parsed.data });
}
