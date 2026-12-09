import { z } from "zod";
import { jsonError, jsonOk, logActivity, requireWorkspace } from "@/lib/auth";
import { sql } from "@/lib/db";

export const dynamic = "force-dynamic";

const schema = z.object({
  status: z.enum(["approved", "rejected"]),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const ctx = await requireWorkspace(request);
  if (ctx instanceof Response) return ctx;
  if (!["owner", "admin"].includes(ctx.role)) {
    return jsonError("Only admins can decide approvals", 403);
  }

  const { id } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("Invalid JSON", 400);
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return jsonError("Invalid status", 400);

  const rows = await sql<{ id: string }>(
    `select id from approvals where id = $1 and workspace_id = $2`,
    [id, ctx.workspaceId],
  );
  if (!rows[0]) return jsonError("Approval not found", 404);

  await sql(
    `update approvals set status = $1 where id = $2 and workspace_id = $3`,
    [parsed.data.status, id, ctx.workspaceId],
  );

  // Keep strategy rows in sync when title matches pending strategies.
  if (parsed.data.status === "approved") {
    await sql(
      `update ai_strategies set status = 'approved', decided_at = now()
       where workspace_id = $1 and status = 'pending'`,
      [ctx.workspaceId],
    );
  }

  await logActivity(
    ctx.workspaceId,
    ctx.viewer,
    `approval_${parsed.data.status}`,
    "approval",
    id,
  );
  return jsonOk({ id, status: parsed.data.status });
}
