import { z } from "zod";
import { jsonError, jsonOk, logActivity, requireWorkspace } from "@/lib/auth";
import { createId } from "@/lib/ids";
import { sql } from "@/lib/db";
import { reserveRateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

const schema = z.object({
  domain: z
    .string()
    .min(3)
    .max(120)
    .regex(/^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/i),
});

export async function GET(request: Request) {
  const ctx = await requireWorkspace(request);
  if (ctx instanceof Response) return ctx;
  const domains = await sql(
    `select * from domains where workspace_id = $1 order by created_at desc`,
    [ctx.workspaceId],
  );
  return jsonOk({ domains });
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
    action: "domain_added",
    limit: 10,
    windowSeconds: 60,
  });
  if (!limited.ok) {
    return jsonError(`Domain rate limit reached. Retry in ${limited.retryAfterSeconds}s.`, 429);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("Invalid JSON", 400);
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return jsonError("Invalid domain", 400);

  const domain = parsed.data.domain.toLowerCase();
  const id = createId();
  try {
    await sql(
      `insert into domains (id, workspace_id, domain, status, spf, dkim, dmarc, reputation)
       values ($1,$2,$3,'pending',false,false,false,70)`,
      [id, ctx.workspaceId, domain],
    );
  } catch {
    return jsonError("Domain already added", 409);
  }
  await logActivity(ctx.workspaceId, ctx.viewer, "domain_added", "domain", id, { domain });
  return jsonOk({ id }, 201);
}
