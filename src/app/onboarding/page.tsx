import { redirect } from "next/navigation";
import { OnboardingWizard } from "@/components/onboarding/OnboardingWizard";
import { sql } from "@/lib/db";
import { getAppSession } from "@/lib/workspace";

export const dynamic = "force-dynamic";

export default async function OnboardingPage() {
  const session = await getAppSession();
  if (!session) redirect("/");

  const rows = await sql<{
    name: string;
    industry: string | null;
    onboarding_step: number;
  }>(
    `select name, industry, onboarding_step from workspaces where id = $1`,
    [session.workspace.id],
  );
  const workspace = rows[0];

  return (
    <div className="bg-atmosphere flex min-h-screen items-center px-4 py-12">
      <OnboardingWizard
        initialName={workspace?.name || session.workspace.name}
        initialIndustry={workspace?.industry || null}
        initialStep={Math.min(workspace?.onboarding_step ?? 0, 2)}
      />
    </div>
  );
}
