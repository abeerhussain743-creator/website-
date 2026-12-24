import { z } from "zod";
import { jsonError, jsonOk, logActivity, requireWorkspace } from "@/lib/auth";
import { sql } from "@/lib/db";
import { reserveRateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const ctx = await requireWorkspace(request);
  if (ctx instanceof Response) return ctx;

  const settings = await sql(
    `select * from settings where workspace_id = $1`,
    [ctx.workspaceId],
  );
  const workspace = await sql(
    `select id, name, industry, timezone, onboarding_step from workspaces where id = $1`,
    [ctx.workspaceId],
  );
  return jsonOk({ settings: settings[0] || null, workspace: workspace[0] || null });
}

const schema = z.object({
  workspaceName: z.string().min(2).max(120).optional(),
  industry: z.string().max(120).optional(),
  timezone: z.string().min(1).max(80).optional(),
  sendingWindowStart: z.number().int().min(0).max(23).optional(),
  sendingWindowEnd: z.number().int().min(0).max(23).optional(),
  trackOpens: z.boolean().optional(),
  trackClicks: z.boolean().optional(),
  unsubscribeFooter: z.boolean().optional(),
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
    action: "settings_updated",
    limit: 20,
    windowSeconds: 60,
  });
  if (!limited.ok) {
    return jsonError(`Settings rate limit reached. Retry in ${limited.retryAfterSeconds}s.`, 429);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("Invalid JSON", 400);
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return jsonError("Invalid settings", 400);
  const d = parsed.data;

  if (d.workspaceName || d.industry !== undefined || d.timezone) {
    await sql(
      `update workspaces set
         name = coalesce($1, name),
         industry = coalesce($2, industry),
         timezone = coalesce($3, timezone),
         updated_at = now()
       where id = $4`,
      [
        d.workspaceName ?? null,
        d.industry ?? null,
        d.timezone ?? null,
        ctx.workspaceId,
      ],
    );
  }

  await sql(
    `insert into settings (workspace_id, sending_window_start, sending_window_end, track_opens, track_clicks, unsubscribe_footer, updated_at)
     values ($1,
       coalesce($2, 9),
       coalesce($3, 17),
       coalesce($4, true),
       coalesce($5, true),
       coalesce($6, true),
       now())
     on conflict (workspace_id) do update set
       sending_window_start = coalesce($2, settings.sending_window_start),
       sending_window_end = coalesce($3, settings.sending_window_end),
       track_opens = coalesce($4, settings.track_opens),
       track_clicks = coalesce($5, settings.track_clicks),
       unsubscribe_footer = coalesce($6, settings.unsubscribe_footer),
       updated_at = now()`,
    [
      ctx.workspaceId,
      d.sendingWindowStart ?? null,
      d.sendingWindowEnd ?? null,
      d.trackOpens ?? null,
      d.trackClicks ?? null,
      d.unsubscribeFooter ?? null,
    ],
  );

  await logActivity(ctx.workspaceId, ctx.viewer, "settings_updated", "settings", ctx.workspaceId);
  return jsonOk({ ok: true });
}
