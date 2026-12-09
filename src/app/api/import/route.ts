import { z } from "zod";
import { jsonError, jsonOk, logActivity, requireWorkspace } from "@/lib/auth";
import { createId } from "@/lib/ids";
import { sql } from "@/lib/db";
import { reserveRateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

const emailOk = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);

const schema = z.object({
  filename: z.string().min(1).max(200),
  mapping: z.record(z.string(), z.string()),
  rows: z.array(z.record(z.string(), z.string())).min(1).max(200),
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
    action: "import_started",
    limit: 10,
    windowSeconds: 60,
  });
  if (!limited.ok) {
    return jsonError(`Import rate limit reached. Retry in ${limited.retryAfterSeconds}s.`, 429);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("Invalid JSON", 400);
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return jsonError("Invalid import payload", 400);

  const { filename, mapping, rows } = parsed.data;
  const emailCol = mapping.email;
  if (!emailCol) return jsonError("Email column mapping required", 400);

  const importId = createId();
  let success = 0;
  let skipped = 0;

  await sql(
    `insert into imports (id, workspace_id, filename, status, total_rows, mapping)
     values ($1,$2,$3,'processing',$4,$5)`,
    [importId, ctx.workspaceId, filename, rows.length, JSON.stringify(mapping)],
  );

  for (const row of rows) {
    const email = (row[emailCol] || "").trim().toLowerCase();
    if (!emailOk(email)) {
      skipped += 1;
      continue;
    }
    const first = mapping.first_name ? row[mapping.first_name]?.trim() || null : null;
    const last = mapping.last_name ? row[mapping.last_name]?.trim() || null : null;
    const company = mapping.company ? row[mapping.company]?.trim() || null : null;
    const title = mapping.title ? row[mapping.title]?.trim() || null : null;

    try {
      await sql(
        `insert into contacts (id, workspace_id, email, first_name, last_name, company, title)
         values ($1,$2,$3,$4,$5,$6,$7)
         on conflict (workspace_id, email) do update set
           first_name = coalesce(excluded.first_name, contacts.first_name),
           last_name = coalesce(excluded.last_name, contacts.last_name),
           company = coalesce(excluded.company, contacts.company),
           title = coalesce(excluded.title, contacts.title),
           updated_at = now()`,
        [createId(), ctx.workspaceId, email, first, last, company, title],
      );
      success += 1;
    } catch {
      skipped += 1;
    }
  }

  await sql(
    `update imports set status = 'completed', success_rows = $1, error_rows = $2, completed_at = now()
     where id = $3 and workspace_id = $4`,
    [success, skipped, importId, ctx.workspaceId],
  );

  await logActivity(ctx.workspaceId, ctx.viewer, "import_completed", "import", importId, {
    success,
    skipped,
  });

  return jsonOk({ importId, success, skipped }, 201);
}
