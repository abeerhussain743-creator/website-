import { z } from "zod";
import { jsonError, jsonOk, logActivity, requireWorkspace } from "@/lib/auth";
import { sql } from "@/lib/db";
import { reserveRateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

const schema = z.object({
  stageId: z.string().min(1).max(40),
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
    action: "deal_stage_updated",
    limit: 60,
    windowSeconds: 60,
  });
  if (!limited.ok) {
    return jsonError(`Deal rate limit reached. Retry in ${limited.retryAfterSeconds}s.`, 429);
  }

  const { id } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("Invalid JSON", 400);
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return jsonError("Invalid stage", 400);

  const deal = await sql<{ id: string; pipeline_id: string }>(
    `select id, pipeline_id from deals where id = $1 and workspace_id = $2`,
    [id, ctx.workspaceId],
  );
  if (!deal[0]) return jsonError("Deal not found", 404);

  const stage = await sql<{ id: string }>(
    `select s.id from pipeline_stages s
     join pipelines p on p.id = s.pipeline_id
     where s.id = $1 and p.workspace_id = $2 and s.pipeline_id = $3`,
    [parsed.data.stageId, ctx.workspaceId, deal[0].pipeline_id],
  );
  if (!stage[0]) return jsonError("Stage not found", 404);

  await sql(
    `update deals set stage_id = $1, updated_at = now() where id = $2 and workspace_id = $3`,
    [parsed.data.stageId, id, ctx.workspaceId],
  );
  await logActivity(ctx.workspaceId, ctx.viewer, "deal_stage_updated", "deal", id);
  return jsonOk({ id, stageId: parsed.data.stageId });
}
