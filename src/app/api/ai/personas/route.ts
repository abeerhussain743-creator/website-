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
    `select * from ai_personas where workspace_id = $1 order by created_at desc`,
    [ctx.workspaceId],
  );
  return jsonOk({ personas: rows });
}

const schema = z.object({
  name: z.string().min(2).max(80),
  voice: z.string().min(3).max(2000),
  sampleOutput: z.string().max(4000).optional(),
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
    action: "persona_created",
    limit: 20,
    windowSeconds: 60,
  });
  if (!limited.ok) {
    return jsonError(`Persona rate limit reached. Retry in ${limited.retryAfterSeconds}s.`, 429);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("Invalid JSON", 400);
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return jsonError("Invalid persona", 400);

  const id = createId();
  await sql(
    `insert into ai_personas (id, workspace_id, name, voice, sample_output, status)
     values ($1,$2,$3,$4,$5,'ready')`,
    [
      id,
      ctx.workspaceId,
      parsed.data.name,
      parsed.data.voice,
      parsed.data.sampleOutput ?? null,
    ],
  );
  await logActivity(ctx.workspaceId, ctx.viewer, "persona_created", "ai_persona", id);
  return jsonOk({ id }, 201);
}
