import { jsonError, jsonOk, logActivity, requireWorkspace } from "@/lib/auth";
import { sql } from "@/lib/db";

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

  const { id } = await context.params;
  const rows = await sql<{ id: string; status: string; name: string }>(
    `select id, status, name from campaigns where id = $1 and workspace_id = $2`,
    [id, ctx.workspaceId],
  );
  if (!rows[0]) return jsonError("Campaign not found", 404);

  const next = rows[0].status === "paused" ? "active" : "paused";
  await sql(
    `update campaigns set status = $1, updated_at = now() where id = $2 and workspace_id = $3`,
    [next, id, ctx.workspaceId],
  );
  await logActivity(ctx.workspaceId, ctx.viewer, `campaign_${next}`, "campaign", id, {
    name: rows[0].name,
  });
  return jsonOk({ id, status: next });
}
