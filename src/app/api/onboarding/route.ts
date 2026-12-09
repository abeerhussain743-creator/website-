import { z } from "zod";
import { jsonError, jsonOk, logActivity, requireWorkspace } from "@/lib/auth";
import { sql } from "@/lib/db";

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
  if (!["owner", "admin", "member"].includes(ctx.role)) {
    return jsonError("Forbidden", 403);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("Invalid JSON", 400);
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return jsonError("Invalid onboarding payload", 400);

  await sql(
    `update workspaces set
       name = coalesce($1, name),
       industry = coalesce($2, industry),
       company_size = coalesce($3, company_size),
       onboarding_step = $4,
       updated_at = now()
     where id = $5`,
    [
      parsed.data.name ?? null,
      parsed.data.industry ?? null,
      parsed.data.companySize ?? null,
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
