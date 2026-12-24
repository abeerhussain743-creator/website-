import { redirect } from "next/navigation";
import { Badge, EmptyState, PageHeader, Stat } from "@/components/ui";
import { sql } from "@/lib/db";
import { getAppSession } from "@/lib/workspace";

export const dynamic = "force-dynamic";

type Metrics = {
  sent?: number;
  opens?: number;
  replies?: number;
  meetings?: number;
  timeSavedHours?: number;
};

type Experiment = { name: string; result: string; status: string };

export default async function IntelligencePage() {
  const session = await getAppSession();
  if (!session) redirect("/");

  const reports = await sql<{
    id: string;
    period: string;
    summary: string;
    metrics: Metrics | string;
    experiments: Experiment[] | string;
    created_at: string;
  }>(
    `select id, period, summary, metrics, experiments, created_at::text
     from monthly_reports where workspace_id = $1
     order by period desc`,
    [session.workspace.id],
  );

  function parseMetrics(raw: Metrics | string): Metrics {
    if (typeof raw === "string") {
      try {
        return JSON.parse(raw) as Metrics;
      } catch {
        return {};
      }
    }
    return raw || {};
  }

  function parseExperiments(raw: Experiment[] | string): Experiment[] {
    if (typeof raw === "string") {
      try {
        return JSON.parse(raw) as Experiment[];
      } catch {
        return [];
      }
    }
    return raw || [];
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Intelligence"
        description="Monthly performance briefs, experiments, and time saved by AI drafts."
      />

      {reports.length === 0 ? (
        <EmptyState
          title="No reports yet"
          description="Monthly intelligence packs will appear after campaign activity."
        />
      ) : (
        reports.map((report) => {
          const metrics = parseMetrics(report.metrics);
          const experiments = parseExperiments(report.experiments);
          return (
            <article key={report.id} className="space-y-4">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <h2 className="font-display text-2xl font-semibold">{report.period}</h2>
                  <p className="mt-1 max-w-2xl text-sm text-ink-muted">{report.summary}</p>
                </div>
                <span className="text-xs text-ink-faint">
                  Generated {new Date(report.created_at).toLocaleDateString()}
                </span>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                <Stat label="Sent" value={(metrics.sent ?? 0).toLocaleString()} />
                <Stat label="Opens" value={(metrics.opens ?? 0).toLocaleString()} tone="success" />
                <Stat label="Replies" value={(metrics.replies ?? 0).toLocaleString()} tone="ai" />
                <Stat label="Meetings" value={String(metrics.meetings ?? 0)} />
                <Stat
                  label="Hours saved"
                  value={String(metrics.timeSavedHours ?? 0)}
                  hint="AI drafts"
                />
              </div>
              <section className="card-surface p-5">
                <h3 className="mb-3 text-sm font-semibold uppercase tracking-[0.08em] text-ink-faint">
                  Experiments
                </h3>
                {experiments.length === 0 ? (
                  <p className="text-sm text-ink-muted">No experiments this period.</p>
                ) : (
                  <ul className="divide-y divide-line">
                    {experiments.map((ex) => (
                      <li
                        key={ex.name}
                        className="flex flex-wrap items-center justify-between gap-2 py-3"
                      >
                        <div>
                          <div className="font-medium">{ex.name}</div>
                          <div className="text-sm text-ink-muted">{ex.result}</div>
                        </div>
                        <Badge
                          tone={
                            ex.status === "winner"
                              ? "success"
                              : ex.status === "running"
                                ? "ai"
                                : "neutral"
                          }
                        >
                          {ex.status}
                        </Badge>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </article>
          );
        })
      )}
    </div>
  );
}
