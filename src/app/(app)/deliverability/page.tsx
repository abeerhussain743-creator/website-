import Link from "next/link";
import { redirect } from "next/navigation";
import { Badge, Button, PageHeader, Stat } from "@/components/ui";
import { pct } from "@/lib/format";
import { sql } from "@/lib/db";
import { getAppSession } from "@/lib/workspace";

export const dynamic = "force-dynamic";

export default async function DeliverabilityPage() {
  const session = await getAppSession();
  if (!session) redirect("/");
  const ws = session.workspace.id;

  const accounts = await sql<{
    email: string;
    status: string;
    health_score: number;
    sent_today: number;
    daily_limit: number;
  }>(
    `select email, status, health_score, sent_today, daily_limit
     from email_accounts where workspace_id = $1 order by health_score asc`,
    [ws],
  );

  const domains = await sql<{
    domain: string;
    status: string;
    reputation: number;
    spf: boolean;
    dkim: boolean;
    dmarc: boolean;
  }>(
    `select domain, status, reputation, spf, dkim, dmarc
     from domains where workspace_id = $1 order by reputation asc`,
    [ws],
  );

  const [campaigns] = await sql<{
    sent: string;
    bounce: string;
  }>(
    `select coalesce(sum(sent_count),0)::text as sent,
            coalesce(sum(bounce_count),0)::text as bounce
     from campaigns where workspace_id = $1`,
    [ws],
  );

  const avgHealth =
    accounts.length === 0
      ? 0
      : Math.round(accounts.reduce((s, a) => s + a.health_score, 0) / accounts.length);
  const avgRep =
    domains.length === 0
      ? 0
      : Math.round(domains.reduce((s, d) => s + d.reputation, 0) / domains.length);
  const sent = Number(campaigns?.sent || 0);
  const bounce = Number(campaigns?.bounce || 0);
  const authIssues = domains.filter((d) => !d.spf || !d.dkim || !d.dmarc).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Deliverability health"
        description="Mailbox scores, domain auth, and bounce pressure across sending infra."
        actions={
          <>
            <Link href="/accounts">
              <Button variant="secondary">Accounts</Button>
            </Link>
            <Link href="/domains">
              <Button variant="secondary">Domains</Button>
            </Link>
          </>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Avg mailbox health" value={`${avgHealth}%`} tone="success" />
        <Stat label="Avg domain reputation" value={`${avgRep}%`} />
        <Stat label="Bounce rate" value={pct(bounce, sent)} hint={`${bounce} bounces`} />
        <Stat label="Auth gaps" value={String(authIssues)} tone={authIssues ? "ai" : "neutral"} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card-surface p-5">
          <h2 className="mb-4 font-display text-xl font-semibold">Mailboxes</h2>
          <ul className="divide-y divide-line">
            {accounts.map((a) => (
              <li key={a.email} className="flex items-center justify-between gap-3 py-3">
                <div>
                  <div className="font-medium">{a.email}</div>
                  <div className="text-xs text-ink-faint">
                    {a.sent_today}/{a.daily_limit} today
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge
                    tone={
                      a.status === "connected"
                        ? "success"
                        : a.status === "warming"
                          ? "warning"
                          : "danger"
                    }
                  >
                    {a.status}
                  </Badge>
                  <span className="text-sm font-semibold">{a.health_score}%</span>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="card-surface p-5">
          <h2 className="mb-4 font-display text-xl font-semibold">Domains</h2>
          <ul className="divide-y divide-line">
            {domains.map((d) => (
              <li key={d.domain} className="py-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="font-medium">{d.domain}</div>
                  <span className="text-sm font-semibold">{d.reputation}%</span>
                </div>
                <div className="mt-2 flex flex-wrap gap-1">
                  <Badge tone={d.spf ? "success" : "danger"}>SPF</Badge>
                  <Badge tone={d.dkim ? "success" : "danger"}>DKIM</Badge>
                  <Badge tone={d.dmarc ? "success" : "danger"}>DMARC</Badge>
                  <Badge tone={d.status === "verified" ? "brand" : "warning"}>
                    {d.status}
                  </Badge>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
