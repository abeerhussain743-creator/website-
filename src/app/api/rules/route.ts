import { z } from "zod";
import { jsonError, jsonOk, logActivity, requireWorkspace } from "@/lib/auth";
import { createId } from "@/lib/ids";
import { sql } from "@/lib/db";
import { reserveRateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

const schema = z.object({
  name: z.string().min(2).max(120),
  description: z.string().max(300).optional(),
  triggerWhen: z.string().min(2).max(200),
  action: z.string().min(2).max(200),
});

export async function GET(request: Request) {
  const ctx = await requireWorkspace(request);
  if (ctx instanceof Response) return ctx;
  const rules = await sql(
    `select * from rules where workspace_id = $1 order by created_at desc`,
    [ctx.workspaceId],
  );
  return jsonOk({ rules });
}

export async function POST(request: Request) {
  const ctx = await requireWorkspace(request);
  if (ctx instanceof Response) return ctx;
  if (!["owner", "admin"].includes(ctx.role)) {
    return jsonError("Forbidden", 403);
  }

  const limited = await reserveRateLimit({
    workspaceId: ctx.workspaceId,
    viewer: ctx.viewer,
    action: "rule_created",
    limit: 20,
    windowSeconds: 60,
  });
  if (!limited.ok) {
    return jsonError(`Rule rate limit reached. Retry in ${limited.retryAfterSeconds}s.`, 429);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("Invalid JSON", 400);
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return jsonError("Invalid rule", 400);

  const id = createId();
  await sql(
    `insert into rules (id, workspace_id, name, description, trigger_when, action, enabled)
     values ($1,$2,$3,$4,$5,$6,true)`,
    [
      id,
      ctx.workspaceId,
      parsed.data.name,
      parsed.data.description ?? null,
      parsed.data.triggerWhen,
      parsed.data.action,
    ],
  );
  await logActivity(ctx.workspaceId, ctx.viewer, "rule_created", "rule", id);
  return jsonOk({ id }, 201);
}
