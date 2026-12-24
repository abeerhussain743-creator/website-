import { sql } from "./db";

export async function isSuppressed(workspaceId: string, email: string) {
  const rows = await sql<{ id: string }>(
    `select id from suppressions where workspace_id = $1 and email = $2 limit 1`,
    [workspaceId, email.toLowerCase()],
  );
  return Boolean(rows[0]);
}

export async function sendingMailbox(workspaceId: string) {
  const rows = await sql<{ id: string; email: string }>(
    `select id, email from email_accounts
     where workspace_id = $1
       and status in ('connected', 'warming')
       and sent_today < daily_limit
     order by health_score desc, created_at asc
     limit 1`,
    [workspaceId],
  );
  return rows[0] ?? null;
}

export async function recordSend(accountId: string | null) {
  if (!accountId) return;
  await sql(
    `update email_accounts set sent_today = sent_today + 1 where id = $1`,
    [accountId],
  );
}
