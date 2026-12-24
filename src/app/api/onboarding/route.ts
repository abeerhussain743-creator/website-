import { z } from "zod";
import { jsonError, jsonOk, logActivity, requireWorkspace } from "@/lib/auth";
import { sql } from "@/lib/db";
import { reserveRateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

const schema = z.object({
  name: z.string().min(2).max(120).optional(),
  industry: z.string().max(120).optional(),
  companySize: z.string().max(40).optional(),
  onboardingStep: z.number().int().min(0).max(10),
});

export async function POST(request: Request) {
  const ctx = await requireWorkspace(request);
  if (ctx instanceof Response) return ctx;
  // Workspace profile fields are owner/admin only; members may only advance step markers.
  const canEditProfile = ["owner", "admin"].includes(ctx.role);
  if (!canEditProfile && !["member"].includes(ctx.role)) {
    return jsonError("Forbidden", 403);
  }

  const limited = await reserveRateLimit({
    workspaceId: ctx.workspaceId,
    viewer: ctx.viewer,
    action: "onboarding_step",
    limit: 30,
    windowSeconds: 60,
  });
  if (!limited.ok) {
    return jsonError(`Onboarding rate limit reached. Retry in ${limited.retryAfterSeconds}s.`, 429);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("Invalid JSON", 400);
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return jsonError("Invalid onboarding payload", 400);

  if (
    !canEditProfile &&
    (parsed.data.name || parsed.data.industry || parsed.data.companySize)
  ) {
    return jsonError("Only owners and admins can edit workspace profile", 403);
  }

  await sql(
    `update workspaces set
       name = coalesce($1, name),
       industry = coalesce($2, industry),
       company_size = coalesce($3, company_size),
       onboarding_step = $4,
       updated_at = now()
     where id = $5`,
    [
      canEditProfile ? (parsed.data.name ?? null) : null,
      canEditProfile ? (parsed.data.industry ?? null) : null,
      canEditProfile ? (parsed.data.companySize ?? null) : null,
      parsed.data.onboardingStep,
      ctx.workspaceId,
    ],
  );

  await logActivity(
    ctx.workspaceId,
    ctx.viewer,
    "onboarding_step",
    "workspace",
    ctx.workspaceId,
    { step: parsed.data.onboardingStep },
  );

  return jsonOk({ ok: true, step: parsed.data.onboardingStep });
}
