import { sql } from "./db";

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
