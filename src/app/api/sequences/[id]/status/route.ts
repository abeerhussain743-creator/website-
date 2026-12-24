import { z } from "zod";
import { jsonError, jsonOk, logActivity, requireWorkspace } from "@/lib/auth";
import { sql } from "@/lib/db";
import { reserveRateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

const schema = z.object({
  status: z.enum(["draft", "active", "paused", "archived"]),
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
    action: "sequence_status",
    limit: 40,
    windowSeconds: 60,
  });
  if (!limited.ok) {
    return jsonError(`Sequence rate limit reached. Retry in ${limited.retryAfterSeconds}s.`, 429);
  }

  const { id } = await context.params;
  const rows = await sql<{ id: string; status: string }>(
    `select id, status from sequences where id = $1 and workspace_id = $2`,
    [id, ctx.workspaceId],
  );
  if (!rows[0]) return jsonError("Sequence not found", 404);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("Invalid JSON", 400);
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return jsonError("Invalid status", 400);

  await sql(
    `update sequences set status = $1, updated_at = now()
     where id = $2 and workspace_id = $3`,
    [parsed.data.status, id, ctx.workspaceId],
  );
  await logActivity(
    ctx.workspaceId,
    ctx.viewer,
    "sequence_status",
    "sequence",
    id,
    { status: parsed.data.status },
  );
  return jsonOk({ id, status: parsed.data.status });
}
