import { jsonError, jsonOk, logActivity, requireWorkspace } from "@/lib/auth";
import { sql } from "@/lib/db";
import { reserveRateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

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
    action: "campaign_status",
    limit: 40,
    windowSeconds: 60,
  });
  if (!limited.ok) {
    return jsonError(`Campaign rate limit reached. Retry in ${limited.retryAfterSeconds}s.`, 429);
  }

  const { id } = await context.params;
  const rows = await sql<{ id: string; status: string; name: string }>(
    `select id, status, name from campaigns where id = $1 and workspace_id = $2`,
    [id, ctx.workspaceId],
  );
  if (!rows[0]) return jsonError("Campaign not found", 404);

  let next: string | null = null;
  if (rows[0].status === "draft") next = "active";
  else if (rows[0].status === "paused") next = "active";
  else if (rows[0].status === "active") next = "paused";
  if (!next) return jsonError("This campaign cannot be launched or paused", 409);

  await sql(
    `update campaigns
     set status = $1,
         started_at = case when $1 = 'active' then coalesce(started_at, now()) else started_at end,
         updated_at = now()
     where id = $2 and workspace_id = $3`,
    [next, id, ctx.workspaceId],
  );
  await logActivity(ctx.workspaceId, ctx.viewer, `campaign_${next}`, "campaign", id, {
    name: rows[0].name,
    from: rows[0].status,
  });
  return jsonOk({ id, status: next });
}
