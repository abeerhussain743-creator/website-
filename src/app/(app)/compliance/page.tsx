import { redirect } from "next/navigation";
import { SuppressionForm } from "@/components/compliance/SuppressionForm";
import { RulesPanel } from "@/components/compliance/RulesPanel";
import { Badge, EmptyState, PageHeader } from "@/components/ui";
import { sql } from "@/lib/db";
import { getAppSession } from "@/lib/workspace";

export const dynamic = "force-dynamic";

export default async function CompliancePage() {
  const session = await getAppSession();
  if (!session) redirect("/");
  const ws = session.workspace.id;

  const suppressions = await sql<{
    id: string;
    email: string;
    reason: string;
    source: string;
    created_at: string;
  }>(
    `select id, email, reason, source, created_at::text
     from suppressions where workspace_id = $1
     order by created_at desc`,
    [ws],
  );

  const rules = await sql<{
    id: string;
    name: string;
    description: string | null;
    trigger_when: string;
    action: string;
    enabled: boolean;
  }>(
    `select id, name, description, trigger_when, action, enabled
     from rules where workspace_id = $1
     order by created_at desc`,
    [ws],
  );

  const activity = await sql<{
    id: string;
    actor_name: string | null;
    action: string;
    entity_type: string | null;
    entity_id: string | null;
    created_at: string;
  }>(
    `select id, actor_name, action, entity_type, entity_id, created_at::text
     from activity_log
     where workspace_id = $1 and coalesce(entity_type, '') <> 'rate_limit'
     order by created_at desc limit 40`,
    [ws],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Compliance"
        description="Suppressions and workspace audit trail."
      />

      <RulesPanel rules={rules} />

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-3 lg:col-span-1">
          <SuppressionForm />
          <section className="card-surface p-4">
            <h3 className="mb-3 text-sm font-semibold">Suppressions</h3>
            {suppressions.length === 0 ? (
              <EmptyState title="None" description="No suppressed addresses." />
            ) : (
              <ul className="divide-y divide-line">
                {suppressions.map((s) => (
                  <li key={s.id} className="py-2.5">
                    <div className="font-medium">{s.email}</div>
                    <div className="text-xs text-ink-muted">{s.reason}</div>
                    <div className="mt-1 flex items-center gap-2">
                      <Badge tone="neutral">{s.source}</Badge>
                      <span className="text-[11px] text-ink-faint">
                        {new Date(s.created_at).toLocaleDateString()}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <section className="card-surface p-5 lg:col-span-2">
          <h2 className="mb-4 font-display text-xl font-semibold">Audit log</h2>
          {activity.length === 0 ? (
            <EmptyState title="No activity" description="Workspace actions will appear here." />
          ) : (
            <ul className="divide-y divide-line">
              {activity.map((row) => (
                <li key={row.id} className="flex flex-wrap items-start justify-between gap-2 py-3">
                  <div>
                    <div className="text-sm font-medium">
                      {row.actor_name || "System"} · {row.action.replace(/_/g, " ")}
                    </div>
                    <div className="text-xs text-ink-faint">
                      {[row.entity_type, row.entity_id].filter(Boolean).join(" · ") || "workspace"}
                    </div>
                  </div>
                  <time className="text-xs text-ink-faint">
                    {new Date(row.created_at).toLocaleString()}
                  </time>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
