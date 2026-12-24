import { redirect } from "next/navigation";
import { AddDomainForm, VerifyDomainButton } from "@/components/domains/DomainActions";
import { Badge, EmptyState, PageHeader, Stat } from "@/components/ui";
import { sql } from "@/lib/db";
import { getAppSession } from "@/lib/workspace";

export const dynamic = "force-dynamic";

export default async function DomainsPage() {
  const session = await getAppSession();
  if (!session) redirect("/");

  const domains = await sql<{
    id: string;
    domain: string;
    status: string;
    spf: boolean;
    dkim: boolean;
    dmarc: boolean;
    reputation: number;
    created_at: string;
  }>(
    `select id, domain, status, spf, dkim, dmarc, reputation, created_at::text
     from domains where workspace_id = $1
     order by created_at desc`,
    [session.workspace.id],
  );

  const verified = domains.filter((d) => d.status === "verified").length;
  const avgRep =
    domains.length === 0
      ? 0
      : Math.round(domains.reduce((s, d) => s + d.reputation, 0) / domains.length);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Domains"
        description="Authentication records and sending reputation for your domains. Verification uses a sample DNS check."
      />

      {["owner", "admin"].includes(session.workspace.role) ? <AddDomainForm /> : null}

      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Domains" value={String(domains.length)} />
        <Stat label="Verified" value={String(verified)} tone="success" />
        <Stat label="Avg reputation" value={`${avgRep}%`} />
      </div>

      {domains.length === 0 ? (
        <EmptyState
          title="No domains"
          description="Add a sending domain and complete SPF, DKIM, and DMARC."
        />
      ) : (
        <div className="space-y-3">
          {domains.map((d) => (
            <article key={d.id} className="card-surface fade-up p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="font-display text-xl font-semibold">{d.domain}</h2>
                    <Badge
                      tone={
                        d.status === "verified"
                          ? "success"
                          : d.status === "failed"
                            ? "danger"
                            : "warning"
                      }
                    >
                      {d.status}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs text-ink-faint">
                    Added {new Date(d.created_at).toLocaleDateString()}
                  </p>
                </div>
                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <div className="font-display text-2xl font-semibold text-brand">
                      {d.reputation}%
                    </div>
                    <div className="text-xs text-ink-faint">Reputation</div>
                  </div>
                  {["owner", "admin"].includes(session.workspace.role) ? (
                    <VerifyDomainButton domainId={d.id} status={d.status} />
                  ) : null}
                </div>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <Badge tone={d.spf ? "success" : "danger"}>SPF {d.spf ? "ok" : "missing"}</Badge>
                <Badge tone={d.dkim ? "success" : "danger"}>
                  DKIM {d.dkim ? "ok" : "missing"}
                </Badge>
                <Badge tone={d.dmarc ? "success" : "danger"}>
                  DMARC {d.dmarc ? "ok" : "missing"}
                </Badge>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
