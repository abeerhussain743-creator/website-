import { z } from "zod";
import { jsonError, jsonOk, logActivity, requireWorkspace } from "@/lib/auth";
import { sql } from "@/lib/db";
import { reserveRateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

const schema = z.object({
  role: z.enum(["admin", "member", "viewer"]).optional(),
  status: z.enum(["active", "disabled"]).optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const ctx = await requireWorkspace(request);
  if (ctx instanceof Response) return ctx;
  if (ctx.role !== "owner") {
    return jsonError("Only the owner can change roles", 403);
  }

  const limited = await reserveRateLimit({
    workspaceId: ctx.workspaceId,
    viewer: ctx.viewer,
    action: "team_updated",
    limit: 30,
    windowSeconds: 60,
  });
  if (!limited.ok) {
    return jsonError(`Team rate limit reached. Retry in ${limited.retryAfterSeconds}s.`, 429);
  }

  const { id } = await context.params;
  const rows = await sql<{ id: string; role: string; user_sub: string }>(
    `select id, role, user_sub from workspace_members
     where id = $1 and workspace_id = $2`,
    [id, ctx.workspaceId],
  );
  if (!rows[0]) return jsonError("Member not found", 404);
  if (rows[0].role === "owner") return jsonError("The owner role cannot be changed", 409);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("Invalid JSON", 400);
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return jsonError("Invalid member update", 400);
  if (!parsed.data.role && !parsed.data.status) {
    return jsonError("Nothing to update", 400);
  }

  await sql(
    `update workspace_members
     set role = coalesce($1, role),
         status = coalesce($2, status)
     where id = $3 and workspace_id = $4`,
    [parsed.data.role ?? null, parsed.data.status ?? null, id, ctx.workspaceId],
  );
  await logActivity(ctx.workspaceId, ctx.viewer, "team_updated", "member", id, parsed.data);
  return jsonOk({ id, ...parsed.data });
}
