import Link from "next/link";
import { redirect } from "next/navigation";
import {
  CreateCampaignForm,
  PauseResumeButton,
} from "@/components/campaigns/CampaignActions";
import { Badge, EmptyState, PageHeader } from "@/components/ui";
import { pct } from "@/lib/format";
import { sql } from "@/lib/db";
import { getAppSession } from "@/lib/workspace";

export const dynamic = "force-dynamic";

function statusTone(status: string) {
  if (status === "active") return "success" as const;
  if (status === "paused") return "warning" as const;
  if (status === "completed") return "brand" as const;
  if (status === "archived") return "neutral" as const;
  return "neutral" as const;
}

export default async function CampaignsPage() {
  const session = await getAppSession();
  if (!session) redirect("/");

  const campaigns = await sql<{
    id: string;
    name: string;
    status: string;
    goal: string | null;
    sent_count: number;
    open_count: number;
    reply_count: number;
    bounce_count: number;
    created_at: string;
  }>(
    `select id, name, status, goal, sent_count, open_count, reply_count, bounce_count, created_at::text
     from campaigns where workspace_id = $1
     order by created_at desc`,
    [session.workspace.id],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Campaigns"
        description="Launch and govern multi-touch outreach with live reply metrics."
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-3">
          {campaigns.length === 0 ? (
            <EmptyState
              title="No campaigns"
              description="Create your first campaign to start sequencing outreach."
            />
          ) : (
            campaigns.map((c) => (
              <div key={c.id} className="card-surface fade-up flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/campaigns/${c.id}`}
                      className="truncate font-medium text-ink hover:text-brand"
                    >
                      {c.name}
                    </Link>
                    <Badge tone={statusTone(c.status)}>{c.status}</Badge>
                  </div>
                  {c.goal ? (
                    <p className="mt-1 text-sm text-ink-muted">{c.goal}</p>
                  ) : null}
                  <div className="mt-2 flex flex-wrap gap-3 text-xs text-ink-faint">
                    <span>{c.sent_count.toLocaleString()} sent</span>
                    <span>
                      {c.open_count.toLocaleString()} opens ({pct(c.open_count, c.sent_count)})
                    </span>
                    <span>
                      {c.reply_count.toLocaleString()} replies ({pct(c.reply_count, c.sent_count)})
                    </span>
                    <span>{c.bounce_count} bounces</span>
                  </div>
                </div>
                <PauseResumeButton campaignId={c.id} status={c.status} />
              </div>
            ))
          )}
        </div>
        <CreateCampaignForm />
      </div>
    </div>
  );
}
