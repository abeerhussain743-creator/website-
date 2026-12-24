import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { PauseResumeButton } from "@/components/campaigns/CampaignActions";
import { Badge, Button, EmptyState, PageHeader, Stat } from "@/components/ui";
import { pct } from "@/lib/format";
import { sql } from "@/lib/db";
import { getAppSession } from "@/lib/workspace";

export const dynamic = "force-dynamic";

export default async function CampaignDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getAppSession();
  if (!session) redirect("/");
  const { id } = await params;

  const rows = await sql<{
    id: string;
    name: string;
    status: string;
    goal: string | null;
    sent_count: number;
    open_count: number;
    reply_count: number;
    bounce_count: number;
    started_at: string | null;
    created_at: string;
  }>(
    `select id, name, status, goal, sent_count, open_count, reply_count, bounce_count,
            started_at::text, created_at::text
     from campaigns where id = $1 and workspace_id = $2`,
    [id, session.workspace.id],
  );
  const campaign = rows[0];
  if (!campaign) notFound();

  const sequences = await sql<{
    id: string;
    name: string;
    status: string;
    step_count: string;
  }>(
    `select s.id, s.name, s.status, count(ss.id)::text as step_count
     from sequences s
     left join sequence_steps ss on ss.sequence_id = s.id
     where s.workspace_id = $1 and s.campaign_id = $2
     group by s.id
     order by s.created_at desc`,
    [session.workspace.id, id],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title={campaign.name}
        description={campaign.goal || "Campaign detail"}
        actions={
          <>
            <Badge
              tone={
                campaign.status === "active"
                  ? "success"
                  : campaign.status === "paused"
                    ? "warning"
                    : "neutral"
              }
            >
              {campaign.status}
            </Badge>
            <PauseResumeButton campaignId={campaign.id} status={campaign.status} />
            <Link href="/campaigns">
              <Button variant="secondary">All campaigns</Button>
            </Link>
          </>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Sent" value={campaign.sent_count.toLocaleString()} />
        <Stat
          label="Open rate"
          value={pct(campaign.open_count, campaign.sent_count)}
          hint={`${campaign.open_count} opens`}
          tone="success"
        />
        <Stat
          label="Reply rate"
          value={pct(campaign.reply_count, campaign.sent_count)}
          hint={`${campaign.reply_count} replies`}
          tone="ai"
        />
        <Stat
          label="Bounces"
          value={String(campaign.bounce_count)}
          hint={
            campaign.started_at
              ? `Started ${new Date(campaign.started_at).toLocaleDateString()}`
              : "Not started"
          }
        />
      </div>

      <section className="card-surface p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-xl font-semibold">Linked sequences</h2>
          <Link href="/sequences/new" className="text-sm text-brand hover:underline">
            New sequence
          </Link>
        </div>
        {sequences.length === 0 ? (
          <EmptyState
            title="No sequences"
            description="Attach a multi-step sequence to automate this campaign."
            action={
              <Link href="/sequences/new">
                <Button>Build sequence</Button>
              </Link>
            }
          />
        ) : (
          <ul className="divide-y divide-line">
            {sequences.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-3 py-3">
                <div>
                  <Link href="/sequences" className="font-medium hover:text-brand">
                    {s.name}
                  </Link>
                  <div className="text-xs text-ink-faint">
                    {s.step_count} steps
                  </div>
                </div>
                <Badge tone={s.status === "active" ? "success" : "neutral"}>
                  {s.status}
                </Badge>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
