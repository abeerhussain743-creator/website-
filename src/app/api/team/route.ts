import { z } from "zod";
import { jsonError, jsonOk, logActivity, requireWorkspace } from "@/lib/auth";
import { createId } from "@/lib/ids";
import { sql } from "@/lib/db";
import { reserveRateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

const schema = z.object({
  email: z.string().email(),
  name: z.string().min(1).max(120),
  role: z.enum(["admin", "member", "viewer"]),
});

export async function GET(request: Request) {
  const ctx = await requireWorkspace(request);
  if (ctx instanceof Response) return ctx;
  const members = await sql(
    `select id, name, email, role, status, created_at
     from workspace_members where workspace_id = $1
     order by created_at asc`,
    [ctx.workspaceId],
  );
  return jsonOk({ members });
}

export async function POST(request: Request) {
  const ctx = await requireWorkspace(request);
  if (ctx instanceof Response) return ctx;
  if (ctx.role !== "owner") {
    return jsonError("Only the owner can invite teammates", 403);
  }

  const limited = await reserveRateLimit({
    workspaceId: ctx.workspaceId,
    viewer: ctx.viewer,
    action: "team_invited",
    limit: 20,
    windowSeconds: 60,
  });
  if (!limited.ok) {
    return jsonError(`Invite rate limit reached. Retry in ${limited.retryAfterSeconds}s.`, 429);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("Invalid JSON", 400);
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return jsonError("Invalid invite", 400);

  const email = parsed.data.email.toLowerCase();
  const existing = await sql<{ id: string }>(
    `select id from workspace_members
     where workspace_id = $1 and lower(email) = $2`,
    [ctx.workspaceId, email],
  );
  if (existing[0]) return jsonError("That person is already on the team", 409);

  const id = createId();
  await sql(
    `insert into workspace_members (id, workspace_id, user_sub, email, name, role, status)
     values ($1,$2,$3,$4,$5,$6,'invited')`,
    [id, ctx.workspaceId, `invite:${email}`, email, parsed.data.name, parsed.data.role],
  );
  await logActivity(ctx.workspaceId, ctx.viewer, "team_invited", "member", id, {
    email,
    role: parsed.data.role,
  });
  return jsonOk({ id }, 201);
}
