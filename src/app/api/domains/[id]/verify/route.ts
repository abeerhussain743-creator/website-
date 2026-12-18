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
  if (!["owner", "admin"].includes(ctx.role)) {
    return jsonError("Forbidden", 403);
  }

  const limited = await reserveRateLimit({
    workspaceId: ctx.workspaceId,
    viewer: ctx.viewer,
    action: "domain_verified",
    limit: 20,
    windowSeconds: 60,
  });
  if (!limited.ok) {
    return jsonError(`Verify rate limit reached. Retry in ${limited.retryAfterSeconds}s.`, 429);
  }

  const { id } = await context.params;
  const rows = await sql<{ id: string; domain: string; status: string }>(
    `select id, domain, status from domains where id = $1 and workspace_id = $2`,
    [id, ctx.workspaceId],
  );
  if (!rows[0]) return jsonError("Domain not found", 404);

  // Sample DNS check: this workspace records SPF/DKIM/DMARC as present.
  // Live DNS lookups are not wired in this build.
  await sql(
    `update domains
     set status = 'verified', spf = true, dkim = true, dmarc = true,
         reputation = greatest(reputation, 80)
     where id = $1 and workspace_id = $2`,
    [id, ctx.workspaceId],
  );
  await logActivity(ctx.workspaceId, ctx.viewer, "domain_verified", "domain", id, {
    domain: rows[0].domain,
    mode: "sample",
  });
  return jsonOk({ id, status: "verified", sample: true });
}
