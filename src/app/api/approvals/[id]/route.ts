import { z } from "zod";
import { jsonError, jsonOk, logActivity, requireWorkspace } from "@/lib/auth";
import { sql } from "@/lib/db";
import { reserveRateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

const schema = z.object({
  status: z.enum(["approved", "rejected"]),
  strategyId: z.string().max(40).optional(),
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

  const limited = await reserveRateLimit({
    workspaceId: ctx.workspaceId,
    viewer: ctx.viewer,
    action: "approval_decided",
    limit: 30,
    windowSeconds: 60,
  });
  if (!limited.ok) {
    return jsonError(`Approval rate limit reached. Retry in ${limited.retryAfterSeconds}s.`, 429);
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

  const rows = await sql<{ id: string; title: string; status: string }>(
    `select id, title, status from approvals where id = $1 and workspace_id = $2`,
    [id, ctx.workspaceId],
  );
  if (!rows[0]) return jsonError("Approval not found", 404);
  if (rows[0].status !== "pending") return jsonError("Approval already decided", 409);

  await sql(
    `update approvals set status = $1 where id = $2 and workspace_id = $3`,
    [parsed.data.status, id, ctx.workspaceId],
  );

  const strategyStatus =
    parsed.data.status === "approved" ? "approved" : "rejected";

  if (parsed.data.strategyId) {
    await sql(
      `update ai_strategies
       set status = $1, decided_at = now()
       where id = $2 and workspace_id = $3 and status = 'pending'`,
      [strategyStatus, parsed.data.strategyId, ctx.workspaceId],
    );
  } else if (/ai strategy/i.test(rows[0].title)) {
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

  if (/sending domain/i.test(rows[0].title) && parsed.data.status === "approved") {
    await sql(
      `update domains
       set status = 'verified', spf = true, dkim = true, dmarc = true,
           reputation = greatest(reputation, 80)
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
