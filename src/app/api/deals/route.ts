import { z } from "zod";
import { jsonError, jsonOk, logActivity, requireWorkspace } from "@/lib/auth";
import { createId } from "@/lib/ids";
import { sql } from "@/lib/db";
import { reserveRateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

const schema = z.object({
  title: z.string().min(2).max(160),
  valueCents: z.number().int().min(0).max(1_000_000_000).optional(),
  contactId: z.string().max(40).optional(),
  stageId: z.string().max(40).optional(),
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
    action: "deal_created",
    limit: 30,
    windowSeconds: 60,
  });
  if (!limited.ok) {
    return jsonError(`Deal rate limit reached. Retry in ${limited.retryAfterSeconds}s.`, 429);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("Invalid JSON", 400);
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return jsonError("Invalid deal", 400);

  const pipelines = await sql<{ id: string }>(
    `select id from pipelines where workspace_id = $1 order by created_at asc limit 1`,
    [ctx.workspaceId],
  );
  if (!pipelines[0]) return jsonError("No pipeline in this workspace", 404);

  let stageId = parsed.data.stageId ?? null;
  if (stageId) {
    const stage = await sql<{ id: string }>(
      `select id from pipeline_stages where id = $1 and pipeline_id = $2`,
      [stageId, pipelines[0].id],
    );
    if (!stage[0]) return jsonError("Stage not found", 404);
  } else {
    const first = await sql<{ id: string }>(
      `select id from pipeline_stages where pipeline_id = $1 order by position asc limit 1`,
      [pipelines[0].id],
    );
    if (!first[0]) return jsonError("Pipeline has no stages", 404);
    stageId = first[0].id;
  }

  if (parsed.data.contactId) {
    const contact = await sql<{ id: string }>(
      `select id from contacts where id = $1 and workspace_id = $2`,
      [parsed.data.contactId, ctx.workspaceId],
    );
    if (!contact[0]) return jsonError("Contact not found", 404);
  }

  const id = createId();
  await sql(
    `insert into deals (id, workspace_id, pipeline_id, stage_id, contact_id, title, value_cents, probability, owner_name)
     values ($1,$2,$3,$4,$5,$6,$7,20,$8)`,
    [
      id,
      ctx.workspaceId,
      pipelines[0].id,
      stageId,
      parsed.data.contactId ?? null,
      parsed.data.title,
      parsed.data.valueCents ?? 0,
      ctx.viewer.name,
    ],
  );
  await logActivity(ctx.workspaceId, ctx.viewer, "deal_created", "deal", id);
  return jsonOk({ id }, 201);
}
