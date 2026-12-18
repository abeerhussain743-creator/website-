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
    `select id, email, display_name, provider, status, daily_limit, sent_today, warmup_enabled, health_score, created_at
     from email_accounts where workspace_id = $1 order by created_at desc`,
    [ctx.workspaceId],
  );
  return jsonOk({ accounts: rows });
}

const schema = z.object({
  email: z.string().email(),
  displayName: z.string().min(1).max(120),
  provider: z.enum(["gmail", "outlook", "smtp", "demo"]),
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
    action: "account_connected",
    limit: 20,
    windowSeconds: 60,
  });
  if (!limited.ok) {
    return jsonError(`Account rate limit reached. Retry in ${limited.retryAfterSeconds}s.`, 429);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("Invalid JSON", 400);
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return jsonError("Invalid account", 400);

  const id = createId();
  try {
    await sql(
      `insert into email_accounts (id, workspace_id, email, display_name, provider, status, health_score)
       values ($1,$2,$3,$4,$5,'connected',85)`,
      [
        id,
        ctx.workspaceId,
        parsed.data.email.toLowerCase(),
        parsed.data.displayName,
        parsed.data.provider,
      ],
    );
  } catch {
    return jsonError("Account already connected", 409);
  }

  await logActivity(ctx.workspaceId, ctx.viewer, "account_connected", "email_account", id);
  return jsonOk({ id }, 201);
}
