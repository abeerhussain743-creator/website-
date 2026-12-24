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
    `select * from sequences where workspace_id = $1 order by created_at desc`,
    [ctx.workspaceId],
  );
  return jsonOk({ sequences: rows });
}

const stepSchema = z.object({
  stepType: z.enum(["email", "wait", "condition", "task"]),
  subject: z.string().max(300).optional(),
  body: z.string().max(20000).optional(),
  waitDays: z.number().int().min(0).max(90).optional(),
});

const createSchema = z.object({
  name: z.string().min(2).max(120),
  campaignId: z.string().max(40).optional(),
  steps: z.array(stepSchema).min(1).max(20),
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
    action: "sequence_created",
    limit: 20,
    windowSeconds: 60,
  });
  if (!limited.ok) {
    return jsonError(`Sequence rate limit reached. Retry in ${limited.retryAfterSeconds}s.`, 429);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("Invalid JSON", 400);
  }
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) return jsonError("Invalid sequence", 400);

  if (parsed.data.campaignId) {
    const owned = await sql<{ id: string }>(
      `select id from campaigns where id = $1 and workspace_id = $2`,
      [parsed.data.campaignId, ctx.workspaceId],
    );
    if (!owned[0]) return jsonError("Campaign not found", 404);
  }

  const id = createId();
  await sql(
    `insert into sequences (id, workspace_id, campaign_id, name, status)
     values ($1,$2,$3,$4,'draft')`,
    [id, ctx.workspaceId, parsed.data.campaignId ?? null, parsed.data.name],
  );

  for (let i = 0; i < parsed.data.steps.length; i++) {
    const step = parsed.data.steps[i];
    await sql(
      `insert into sequence_steps (id, sequence_id, position, step_type, subject, body, wait_days)
       values ($1,$2,$3,$4,$5,$6,$7)`,
      [
        createId(),
        id,
        i,
        step.stepType,
        step.subject ?? null,
        step.body ?? null,
        step.waitDays ?? null,
      ],
    );
  }

  await logActivity(ctx.workspaceId, ctx.viewer, "sequence_created", "sequence", id);
  return jsonOk({ id }, 201);
}
