import { jsonError, jsonOk, logActivity, requireWorkspace } from "@/lib/auth";
import { sql } from "@/lib/db";
import { reserveRateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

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
    action: "account_updated",
    limit: 30,
    windowSeconds: 60,
  });
  if (!limited.ok) {
    return jsonError(`Account rate limit reached. Retry in ${limited.retryAfterSeconds}s.`, 429);
  }

  const { id } = await context.params;
  const rows = await sql<{ id: string; status: string }>(
    `select id, status from email_accounts where id = $1 and workspace_id = $2`,
    [id, ctx.workspaceId],
  );
  if (!rows[0]) return jsonError("Account not found", 404);

  let body: unknown = {};
  try {
    const text = await request.text();
    body = text ? JSON.parse(text) : {};
  } catch {
    return jsonError("Invalid JSON", 400);
  }
  const next =
    typeof body === "object" &&
    body !== null &&
    "status" in body &&
    (body as { status?: string }).status
      ? (body as { status: string }).status
      : rows[0].status === "disconnected"
        ? "connected"
        : "disconnected";

  if (!["connected", "disconnected", "warming"].includes(next)) {
    return jsonError("Invalid account status", 400);
  }

  await sql(
    `update email_accounts set status = $1 where id = $2 and workspace_id = $3`,
    [next, id, ctx.workspaceId],
  );
  await logActivity(ctx.workspaceId, ctx.viewer, "account_updated", "email_account", id, {
    status: next,
  });
  return jsonOk({ id, status: next });
}
