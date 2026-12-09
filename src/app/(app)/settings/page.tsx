import { redirect } from "next/navigation";
import { SettingsForm } from "@/components/settings/SettingsForm";
import { PageHeader } from "@/components/ui";
import { sql } from "@/lib/db";
import { getAppSession } from "@/lib/workspace";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const session = await getAppSession();
  if (!session) redirect("/");
  const ws = session.workspace.id;

  const workspace = await sql<{
    name: string;
    industry: string | null;
    timezone: string;
  }>(`select name, industry, timezone from workspaces where id = $1`, [ws]);

  const settings = await sql<{
    sending_window_start: number;
    sending_window_end: number;
    track_opens: boolean;
    track_clicks: boolean;
    unsubscribe_footer: boolean;
  }>(
    `select sending_window_start, sending_window_end, track_opens, track_clicks, unsubscribe_footer
     from settings where workspace_id = $1`,
    [ws],
  );

  const w = workspace[0];
  const s = settings[0];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        description="Workspace identity, sending windows, and tracking preferences."
      />
      <SettingsForm
        initial={{
          workspaceName: w?.name || session.workspace.name,
          industry: w?.industry || null,
          timezone: w?.timezone || "UTC",
          sendingWindowStart: s?.sending_window_start ?? 9,
          sendingWindowEnd: s?.sending_window_end ?? 17,
          trackOpens: s?.track_opens ?? true,
          trackClicks: s?.track_clicks ?? true,
          unsubscribeFooter: s?.unsubscribe_footer ?? true,
        }}
      />
    </div>
  );
}
