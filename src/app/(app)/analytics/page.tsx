import { redirect } from "next/navigation";
import { Badge, EmptyState, PageHeader, Stat } from "@/components/ui";
import { pct } from "@/lib/format";
import { sql } from "@/lib/db";
import { getAppSession } from "@/lib/workspace";

export const dynamic = "force-dynamic";

export default async function AnalyticsPage() {
  const session = await getAppSession();
  if (!session) redirect("/");

  const campaigns = await sql<{
    id: string;
    name: string;
    status: string;
    sent_count: number;
    open_count: number;
    reply_count: number;
    bounce_count: number;
  }>(
    `select id, name, status, sent_count, open_count, reply_count, bounce_count
     from campaigns where workspace_id = $1
     order by sent_count desc`,
    [session.workspace.id],
  );

  const totals = campaigns.reduce(
    (acc, c) => {
      acc.sent += c.sent_count;
      acc.opens += c.open_count;
      acc.replies += c.reply_count;
      acc.bounces += c.bounce_count;
      return acc;
    },
    { sent: 0, opens: 0, replies: 0, bounces: 0 },
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Analytics"
        description="Funnel metrics across campaigns — send, open, reply, bounce."
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Sent" value={totals.sent.toLocaleString()} />
        <Stat
          label="Open rate"
          value={pct(totals.opens, totals.sent)}
          hint={`${totals.opens.toLocaleString()} opens`}
          tone="success"
        />
        <Stat
          label="Reply rate"
          value={pct(totals.replies, totals.sent)}
          hint={`${totals.replies.toLocaleString()} replies`}
          tone="ai"
        />
        <Stat
          label="Bounce rate"
          value={pct(totals.bounces, totals.sent)}
          hint={`${totals.bounces} bounces`}
        />
      </div>

      <section className="card-surface p-5">
        <h2 className="mb-4 font-display text-xl font-semibold">Campaign funnel</h2>
        {campaigns.length === 0 ? (
          <EmptyState title="No campaign data" description="Launch a campaign to populate the funnel." />
        ) : (
          <div className="space-y-4">
            {campaigns.map((c) => {
              const openPct = totals.sent ? (c.open_count / Math.max(c.sent_count, 1)) * 100 : 0;
              const replyPct = totals.sent ? (c.reply_count / Math.max(c.sent_count, 1)) * 100 : 0;
              return (
                <div key={c.id} className="rounded-xl border border-line p-4">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{c.name}</span>
                      <Badge tone={c.status === "active" ? "success" : "neutral"}>
                        {c.status}
                      </Badge>
                    </div>
                    <span className="text-xs text-ink-faint">
                      {c.sent_count.toLocaleString()} sent
                    </span>
                  </div>
                  <div className="space-y-2">
                    <Bar label="Opens" value={openPct} detail={pct(c.open_count, c.sent_count)} tone="bg-success" />
                    <Bar label="Replies" value={replyPct} detail={pct(c.reply_count, c.sent_count)} tone="bg-ai" />
                    <Bar
                      label="Bounces"
                      value={Math.min(100, (c.bounce_count / Math.max(c.sent_count, 1)) * 100 * 5)}
                      detail={pct(c.bounce_count, c.sent_count)}
                      tone="bg-danger"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

function Bar({
  label,
  value,
  detail,
  tone,
}: {
  label: string;
  value: number;
  detail: string;
  tone: string;
}) {
  return (
    <div>
      <div className="mb-1 flex justify-between text-xs text-ink-muted">
        <span>{label}</span>
        <span>{detail}</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-slate-100">
        <div
          className={`h-full rounded-full ${tone}`}
          style={{ width: `${Math.min(100, Math.max(2, value))}%` }}
        />
      </div>
    </div>
  );
}
