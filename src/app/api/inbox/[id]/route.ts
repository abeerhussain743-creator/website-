import { z } from "zod";
import { jsonError, jsonOk, logActivity, requireWorkspace } from "@/lib/auth";
import { createId } from "@/lib/ids";
import { sql } from "@/lib/db";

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

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const ctx = await requireWorkspace(request);
  if (ctx instanceof Response) return ctx;
  if (!["owner", "admin", "member"].includes(ctx.role)) {
    return jsonError("Forbidden", 403);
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

  const messageId = createId();
  await sql(
    `insert into messages (id, thread_id, workspace_id, direction, from_email, from_name, to_email, body_text)
     values ($1,$2,$3,'outbound','outreach@aether.demo',$4,$5,$6)`,
    [messageId, id, ctx.workspaceId, ctx.viewer.name, toEmail, parsed.data.body],
  );
  await sql(
    `update threads set folder = 'sent', unread = false, last_message_at = now(), status = 'open'
     where id = $1 and workspace_id = $2`,
    [id, ctx.workspaceId],
  );
  await logActivity(ctx.workspaceId, ctx.viewer, "reply_sent", "thread", id);
  return jsonOk({ messageId }, 201);
}
