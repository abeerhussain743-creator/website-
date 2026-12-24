import { z } from "zod";
import { jsonError, jsonOk, logActivity, requireWorkspace } from "@/lib/auth";
import { createId } from "@/lib/ids";
import { sql } from "@/lib/db";
import { reserveRateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const ctx = await requireWorkspace(request);
  if (ctx instanceof Response) return ctx;
  const url = new URL(request.url);
  const q = (url.searchParams.get("q") || "").trim();
  const rows = q
    ? await sql(
        `select * from contacts
         where workspace_id = $1 and (
           email ilike $2 or company ilike $2 or first_name ilike $2 or last_name ilike $2
         )
         order by lead_score desc, created_at desc
         limit 100`,
        [ctx.workspaceId, `%${q}%`],
      )
    : await sql(
        `select * from contacts where workspace_id = $1 order by lead_score desc, created_at desc limit 100`,
        [ctx.workspaceId],
      );
  return jsonOk({ contacts: rows });
}

const schema = z.object({
  email: z.string().email(),
  firstName: z.string().max(80).optional(),
  lastName: z.string().max(80).optional(),
  company: z.string().max(120).optional(),
  title: z.string().max(120).optional(),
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
    action: "contact_created",
    limit: 60,
    windowSeconds: 60,
  });
  if (!limited.ok) {
    return jsonError(`Contact rate limit reached. Retry in ${limited.retryAfterSeconds}s.`, 429);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("Invalid JSON", 400);
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return jsonError("Invalid contact", 400);

  const id = createId();
  try {
    await sql(
      `insert into contacts (id, workspace_id, email, first_name, last_name, company, title)
       values ($1,$2,$3,$4,$5,$6,$7)`,
      [
        id,
        ctx.workspaceId,
        parsed.data.email.toLowerCase(),
        parsed.data.firstName ?? null,
        parsed.data.lastName ?? null,
        parsed.data.company ?? null,
        parsed.data.title ?? null,
      ],
    );
  } catch {
    return jsonError("Contact already exists", 409);
  }

  await logActivity(ctx.workspaceId, ctx.viewer, "contact_created", "contact", id);
  return jsonOk({ id }, 201);
}
