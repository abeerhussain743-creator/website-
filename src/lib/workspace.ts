import { getIdentity } from "../../cursor/identity.js";
import { sql } from "./db";
import { ensureDemoWorkspace } from "./seed";

export type AppSession = {
  viewer: { sub: string; email: string; name: string; simulated: boolean };
  workspace: {
    id: string;
    name: string;
    slug: string;
    onboardingStep: number;
    role: string;
  };
};

export async function getAppSession(request?: Request): Promise<AppSession | null> {
  const identity = await getIdentity(request ?? new Request("http://local"));
  if (!identity.verified || identity.kind === "key") return null;

  const viewer = {
    sub: identity.sub,
    email: identity.email || "unknown@example.com",
    name: identity.name || "User",
    simulated: Boolean(identity.simulated),
  };

  await ensureDemoWorkspace(viewer);

  const rows = await sql<{
    id: string;
    name: string;
    slug: string;
    onboarding_step: number;
    role: string;
  }>(
    `select w.id, w.name, w.slug, w.onboarding_step, wm.role
     from workspaces w
     join workspace_members wm on wm.workspace_id = w.id
     where wm.user_sub = $1 and wm.status = 'active'
     order by w.created_at asc
     limit 1`,
    [viewer.sub],
  );

  if (!rows[0]) return null;

  return {
    viewer,
    workspace: {
      id: rows[0].id,
      name: rows[0].name,
      slug: rows[0].slug,
      onboardingStep: rows[0].onboarding_step,
      role: rows[0].role,
    },
  };
}
