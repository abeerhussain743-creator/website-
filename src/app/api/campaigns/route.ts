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
    `select * from campaigns where workspace_id = $1 order by created_at desc`,
    [ctx.workspaceId],
  );
  return jsonOk({ campaigns: rows });
}

const createSchema = z.object({
  name: z.string().min(2).max(120),
  goal: z.string().max(300).optional(),
});

export async function POST(request: Request) {
  const ctx = await requireWorkspace(request);
  if (ctx instanceof Response) return ctx;
  if (!["owner", "admin", "member"].includes(ctx.role)) {
    return jsonError("Forbidden", 403);
  }

  const limited = await reserveRateLimit({
    workspaceId: ctx.workspaceId,
    viewer: ctx.viewer,
    action: "campaign_created",
    limit: 20,
    windowSeconds: 60,
  });
  if (!limited.ok) {
    return jsonError(`Campaign rate limit reached. Retry in ${limited.retryAfterSeconds}s.`, 429);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("Invalid JSON", 400);
  }
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) return jsonError("Invalid campaign", 400);

  const id = createId();
  await sql(
    `insert into campaigns (id, workspace_id, name, goal, status)
     values ($1,$2,$3,$4,'draft')`,
    [id, ctx.workspaceId, parsed.data.name, parsed.data.goal ?? null],
  );
  await logActivity(ctx.workspaceId, ctx.viewer, "campaign_created", "campaign", id);
  return jsonOk({ id }, 201);
}
