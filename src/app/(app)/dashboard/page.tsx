import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, Sparkles } from "lucide-react";
import { Badge, Button, EmptyState, PageHeader, Stat } from "@/components/ui";
import { money, pct } from "@/lib/format";
import { sql } from "@/lib/db";
import { getAppSession } from "@/lib/workspace";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const session = await getAppSession();
  if (!session) redirect("/");
  const ws = session.workspace.id;

  const [campaignAgg] = await sql<{
    sent: string;
    opens: string;
    replies: string;
  }>(
    `select coalesce(sum(sent_count),0)::text as sent,
            coalesce(sum(open_count),0)::text as opens,
            coalesce(sum(reply_count),0)::text as replies
     from campaigns where workspace_id = $1`,
    [ws],
  );

  const [openThreads] = await sql<{ count: string }>(
    `select count(*)::text as count from threads
     where workspace_id = $1 and status = 'open' and folder = 'inbox'`,
    [ws],
  );

  const [pipeline] = await sql<{ value: string }>(
    `select coalesce(sum(value_cents),0)::text as value
     from deals where workspace_id = $1`,
    [ws],
  );

  const [deliverability] = await sql<{ avg: string }>(
    `select coalesce(round(avg(health_score)),0)::text as avg
     from email_accounts where workspace_id = $1`,
    [ws],
  );

  const activity = await sql<{
    id: string;
    actor_name: string | null;
    action: string;
    entity_type: string | null;
    created_at: string;
  }>(
    `select id, actor_name, action, entity_type, created_at::text
     from activity_log
     where workspace_id = $1 and coalesce(entity_type, '') <> 'rate_limit'
     order by created_at desc limit 8`,
    [ws],
  );

  const urgent = await sql<{
    id: string;
    subject: string;
    priority: string;
    ai_summary: string | null;
    contact_name: string | null;
    company: string | null;
  }>(
    `select t.id, t.subject, t.priority, t.ai_summary,
            trim(coalesce(c.first_name,'') || ' ' || coalesce(c.last_name,'')) as contact_name,
            c.company
     from threads t
     left join contacts c on c.id = t.contact_id
     where t.workspace_id = $1 and t.folder = 'inbox' and t.priority in ('urgent','high')
     order by case t.priority when 'urgent' then 0 else 1 end, t.last_message_at desc
     limit 5`,
    [ws],
  );

  const strategies = await sql<{
    id: string;
    title: string;
    summary: string;
  }>(
    `select id, title, summary from ai_strategies
     where workspace_id = $1 and status = 'pending'
     order by created_at desc limit 1`,
    [ws],
  );

  const sent = Number(campaignAgg?.sent || 0);
  const opens = Number(campaignAgg?.opens || 0);
  const replies = Number(campaignAgg?.replies || 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Executive dashboard"
        description={`Overview for ${session.workspace.name} — campaigns, inbox, and pipeline health.`}
        actions={
          <>
            <Link href="/compose">
              <Button variant="secondary">Compose</Button>
            </Link>
            <Link href="/campaigns">
              <Button>New campaign</Button>
            </Link>
          </>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
        <Stat label="Campaigns sent" value={sent.toLocaleString()} hint="All time" />
        <Stat label="Opens" value={opens.toLocaleString()} hint={pct(opens, sent)} tone="success" />
        <Stat label="Replies" value={replies.toLocaleString()} hint={pct(replies, sent)} tone="ai" />
        <Stat label="Open threads" value={openThreads?.count || "0"} hint="Inbox" />
        <Stat
          label="Pipeline value"
          value={money(Number(pipeline?.value || 0))}
          hint="All stages"
        />
        <Stat
          label="Deliverability"
          value={`${deliverability?.avg || 0}%`}
          hint="Account avg"
          tone="success"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <section className="card-surface fade-up lg:col-span-2 p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-xl font-semibold text-ink">Recent activity</h2>
            <Link href="/compliance" className="text-sm text-brand hover:underline">
              Audit log
            </Link>
          </div>
          {activity.length === 0 ? (
            <EmptyState title="No activity yet" description="Actions across campaigns and inbox will appear here." />
          ) : (
            <ul className="divide-y divide-line">
              {activity.map((row) => (
                <li key={row.id} className="flex items-start justify-between gap-3 py-3">
                  <div>
                    <div className="text-sm font-medium text-ink">
                      {row.actor_name || "System"} · {row.action.replace(/_/g, " ")}
                    </div>
                    <div className="text-xs text-ink-faint">
                      {row.entity_type || "workspace"} ·{" "}
                      {new Date(row.created_at).toLocaleString()}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="space-y-4">
          {strategies[0] ? (
            <div className="card-surface fade-up fade-up-delay-1 border-ai/20 bg-gradient-to-br from-white to-ai-soft/40 p-5">
              <div className="mb-2 flex items-center gap-2 text-ai">
                <Sparkles className="h-4 w-4" />
                <Badge tone="ai">AI strategy pending</Badge>
              </div>
              <h3 className="font-display text-lg font-semibold text-ink">
                {strategies[0].title}
              </h3>
              <p className="mt-2 text-sm text-ink-muted">{strategies[0].summary}</p>
              <Link href="/ai/strategy" className="mt-4 inline-flex">
                <Button variant="ai" className="gap-1">
                  Review strategy <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            </div>
          ) : null}

          <div className="card-surface fade-up fade-up-delay-2 p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-xl font-semibold">Urgent inbox</h2>
              <Link href="/inbox" className="text-sm text-brand hover:underline">
                Open inbox
              </Link>
            </div>
            {urgent.length === 0 ? (
              <p className="text-sm text-ink-muted">No high-priority threads right now.</p>
            ) : (
              <ul className="space-y-3">
                {urgent.map((t) => (
                  <li key={t.id}>
                    <Link
                      href={`/inbox/${t.id}`}
                      className="block rounded-xl border border-transparent p-2 hover:border-line hover:bg-slate-50"
                    >
                      <div className="flex items-center gap-2">
                        <Badge tone={t.priority === "urgent" ? "danger" : "warning"}>
                          {t.priority}
                        </Badge>
                        <span className="truncate text-sm font-medium">{t.subject}</span>
                      </div>
                      <p className="mt-1 line-clamp-2 text-xs text-ink-muted">
                        {t.contact_name?.trim() || "Unknown"}
                        {t.company ? ` · ${t.company}` : ""}
                        {t.ai_summary ? ` — ${t.ai_summary}` : ""}
                      </p>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>

      <section className="card-surface fade-up p-5">
        <div className="mb-4">
          <h2 className="font-display text-xl font-semibold">All product modules</h2>
          <p className="mt-1 text-sm text-ink-muted">
            Jump anywhere in the workspace — every surface is live.
          </p>
        </div>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {[
            ["/inbox", "Unified inbox"],
            ["/compose", "Compose"],
            ["/campaigns", "Campaigns"],
            ["/sequences", "Sequences"],
            ["/pipeline", "Pipeline"],
            ["/contacts", "Contacts"],
            ["/import", "Bulk import"],
            ["/ai/personalization", "AI Studio"],
            ["/ai/strategy", "Strategy center"],
            ["/intelligence", "Intelligence"],
            ["/accounts", "Email accounts"],
            ["/domains", "Domains"],
            ["/deliverability", "Deliverability"],
            ["/analytics", "Analytics"],
            ["/team", "Team"],
            ["/permissions", "Permissions"],
            ["/compliance", "Compliance"],
            ["/settings", "Settings"],
            ["/notifications", "Notifications"],
            ["/search", "Search"],
          ].map(([href, label]) => (
            <Link
              key={href}
              href={href}
              className="rounded-xl border border-line px-3 py-2 text-sm text-ink-muted transition hover:border-brand/30 hover:bg-brand-soft hover:text-brand"
            >
              {label} →
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
