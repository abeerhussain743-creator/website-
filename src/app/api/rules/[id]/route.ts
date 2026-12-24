import { z } from "zod";
import { jsonError, jsonOk, logActivity, requireWorkspace } from "@/lib/auth";
import { sql } from "@/lib/db";
import { reserveRateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

const schema = z.object({
  enabled: z.boolean(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const ctx = await requireWorkspace(request);
  if (ctx instanceof Response) return ctx;
  if (!["owner", "admin"].includes(ctx.role)) {
    return jsonError("Forbidden", 403);
  }

  const limited = await reserveRateLimit({
    workspaceId: ctx.workspaceId,
    viewer: ctx.viewer,
    action: "rule_updated",
    limit: 40,
    windowSeconds: 60,
  });
  if (!limited.ok) {
    return jsonError(`Rule rate limit reached. Retry in ${limited.retryAfterSeconds}s.`, 429);
  }

  const { id } = await context.params;
  const rows = await sql<{ id: string }>(
    `select id from rules where id = $1 and workspace_id = $2`,
    [id, ctx.workspaceId],
  );
  if (!rows[0]) return jsonError("Rule not found", 404);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("Invalid JSON", 400);
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return jsonError("Invalid rule update", 400);

  await sql(
    `update rules set enabled = $1 where id = $2 and workspace_id = $3`,
    [parsed.data.enabled, id, ctx.workspaceId],
  );
  await logActivity(ctx.workspaceId, ctx.viewer, "rule_updated", "rule", id, parsed.data);
  return jsonOk({ id, enabled: parsed.data.enabled });
}
