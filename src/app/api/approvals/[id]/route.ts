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

  const rows = await sql<{ id: string; title: string }>(
    `select id, title from approvals where id = $1 and workspace_id = $2`,
    [id, ctx.workspaceId],
  );
  if (!rows[0]) return jsonError("Approval not found", 404);

  await sql(
    `update approvals set status = $1 where id = $2 and workspace_id = $3`,
    [parsed.data.status, id, ctx.workspaceId],
  );

  // Only sync a single matching strategy for AI-strategy approvals — never all pending rows.
  if (/ai strategy/i.test(rows[0].title)) {
    const strategyStatus =
      parsed.data.status === "approved" ? "approved" : "rejected";
    await sql(
      `update ai_strategies
       set status = $1, decided_at = now()
       where id = (
         select id from ai_strategies
         where workspace_id = $2 and status = 'pending'
         order by created_at desc
         limit 1
       )`,
      [strategyStatus, ctx.workspaceId],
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
