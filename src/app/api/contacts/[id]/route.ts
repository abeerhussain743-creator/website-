import { z } from "zod";
import { jsonError, jsonOk, logActivity, requireWorkspace } from "@/lib/auth";
import { sql } from "@/lib/db";
import { reserveRateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

const schema = z.object({
  status: z.enum(["active", "unsubscribed", "bounced", "suppressed"]).optional(),
  leadScore: z.number().int().min(0).max(100).optional(),
  firstName: z.string().max(80).optional(),
  lastName: z.string().max(80).optional(),
  company: z.string().max(120).optional(),
  title: z.string().max(120).optional(),
});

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
    action: "contact_updated",
    limit: 60,
    windowSeconds: 60,
  });
  if (!limited.ok) {
    return jsonError(`Contact rate limit reached. Retry in ${limited.retryAfterSeconds}s.`, 429);
  }

  const { id } = await context.params;
  const rows = await sql<{ id: string }>(
    `select id from contacts where id = $1 and workspace_id = $2`,
    [id, ctx.workspaceId],
  );
  if (!rows[0]) return jsonError("Contact not found", 404);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("Invalid JSON", 400);
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return jsonError("Invalid contact update", 400);
  const d = parsed.data;
  if (
    d.status === undefined &&
    d.leadScore === undefined &&
    d.firstName === undefined &&
    d.lastName === undefined &&
    d.company === undefined &&
    d.title === undefined
  ) {
    return jsonError("Nothing to update", 400);
  }

  await sql(
    `update contacts set
       status = coalesce($1, status),
       lead_score = coalesce($2, lead_score),
       first_name = coalesce($3, first_name),
       last_name = coalesce($4, last_name),
       company = coalesce($5, company),
       title = coalesce($6, title),
       updated_at = now()
     where id = $7 and workspace_id = $8`,
    [
      d.status ?? null,
      d.leadScore ?? null,
      d.firstName ?? null,
      d.lastName ?? null,
      d.company ?? null,
      d.title ?? null,
      id,
      ctx.workspaceId,
    ],
  );
  await logActivity(ctx.workspaceId, ctx.viewer, "contact_updated", "contact", id, d);
  return jsonOk({ id, ...d });
}
