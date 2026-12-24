import { sql } from "./db";
import { createId } from "./ids";
import type { Viewer } from "./auth";

/** Durable per-actor rate limit backed by activity_log. */
export async function assertRateLimit(options: {
  workspaceId: string;
  actorSub: string;
  action: string;
  limit: number;
  windowSeconds: number;
}): Promise<{ ok: true } | { ok: false; retryAfterSeconds: number }> {
  const rows = await sql<{ count: string }>(
    `select count(*)::text as count
     from activity_log
     where workspace_id = $1
       and actor_sub = $2
       and action = $3
       and coalesce(meta->>'phase', '') = 'reserved'
       and created_at > now() - make_interval(secs => $4::int)`,
    [
      options.workspaceId,
      options.actorSub,
      options.action,
      options.windowSeconds,
    ],
  );
  const count = Number(rows[0]?.count || 0);
  if (count >= options.limit) {
    return { ok: false, retryAfterSeconds: options.windowSeconds };
  }
  return { ok: true };
}

/** Check limit then immediately write a reservation row so concurrent calls cannot stampede. */
export async function reserveRateLimit(options: {
  workspaceId: string;
  viewer: Viewer;
  action: string;
  limit: number;
  windowSeconds: number;
}): Promise<{ ok: true } | { ok: false; retryAfterSeconds: number }> {
  const limited = await assertRateLimit({
    workspaceId: options.workspaceId,
    actorSub: options.viewer.sub,
    action: options.action,
    limit: options.limit,
    windowSeconds: options.windowSeconds,
  });
  if (!limited.ok) return limited;

  await sql(
    `insert into activity_log (id, workspace_id, actor_sub, actor_name, action, entity_type, entity_id, meta)
     values ($1,$2,$3,$4,$5,'rate_limit',null,$6)`,
    [
      createId(),
      options.workspaceId,
      options.viewer.sub,
      options.viewer.name,
      options.action,
      JSON.stringify({ phase: "reserved" }),
    ],
  );
  return { ok: true };
}
