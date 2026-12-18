import { z } from "zod";
import { jsonError, jsonOk, logActivity, requireWorkspace } from "@/lib/auth";
import { createId } from "@/lib/ids";
import { sql } from "@/lib/db";
import { reserveRateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const ctx = await requireWorkspace(request);
  if (ctx instanceof Response) return ctx;
  const rows = await sql(
    `select * from suppressions where workspace_id = $1 order by created_at desc`,
    [ctx.workspaceId],
  );
  return jsonOk({ suppressions: rows });
}

const schema = z.object({
  email: z.string().email(),
  reason: z.string().min(2).max(300),
});

export async function POST(request: Request) {
  const ctx = await requireWorkspace(request);
  if (ctx instanceof Response) return ctx;
  if (!["owner", "admin"].includes(ctx.role)) {
    return jsonError("Forbidden", 403);
  }

  const limited = await reserveRateLimit({
    workspaceId: ctx.workspaceId,
    viewer: ctx.viewer,
    action: "suppression_added",
    limit: 30,
    windowSeconds: 60,
  });
  if (!limited.ok) {
    return jsonError(`Suppression rate limit reached. Retry in ${limited.retryAfterSeconds}s.`, 429);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("Invalid JSON", 400);
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return jsonError("Invalid suppression", 400);

  const id = createId();
  const email = parsed.data.email.toLowerCase();
  try {
    await sql(
      `insert into suppressions (id, workspace_id, email, reason, source)
       values ($1,$2,$3,$4,'manual')`,
      [id, ctx.workspaceId, email, parsed.data.reason],
    );
  } catch {
    return jsonError("Already suppressed", 409);
  }

  await sql(
    `update contacts set status = 'suppressed', updated_at = now()
     where workspace_id = $1 and email = $2`,
    [ctx.workspaceId, email],
  );

  await logActivity(ctx.workspaceId, ctx.viewer, "suppression_added", "suppression", id, {
    email,
  });
  return jsonOk({ id }, 201);
}
