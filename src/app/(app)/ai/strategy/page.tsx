import { redirect } from "next/navigation";
import { ApprovalActions } from "@/components/approvals/ApprovalActions";
import { Badge, EmptyState, PageHeader } from "@/components/ui";
import { sql } from "@/lib/db";
import { getAppSession } from "@/lib/workspace";

export const dynamic = "force-dynamic";

export default async function StrategyPage() {
  const session = await getAppSession();
  if (!session) redirect("/");
  const ws = session.workspace.id;

  const strategies = await sql<{
    id: string;
    title: string;
    summary: string;
    proposal: { changes?: string[]; expectedLift?: string } | string;
    status: string;
    created_at: string;
    decided_at: string | null;
  }>(
    `select id, title, summary, proposal, status, created_at::text, decided_at::text
     from ai_strategies where workspace_id = $1
     order by created_at desc`,
    [ws],
  );

  const approvals = await sql<{
    id: string;
    title: string;
    description: string;
    status: string;
  }>(
    `select id, title, description, status from approvals
     where workspace_id = $1 and status = 'pending'
     order by created_at desc`,
    [ws],
  );

  function proposalOf(raw: (typeof strategies)[0]["proposal"]) {
    if (typeof raw === "string") {
      try {
        return JSON.parse(raw) as { changes?: string[]; expectedLift?: string };
      } catch {
        return {};
      }
    }
    return raw || {};
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Strategy Center"
        description="AI proposals for cadence, messaging, and deliverability — approve before apply."
      />

      {strategies.length === 0 ? (
        <EmptyState
          title="No strategies"
          description="When Aether proposes changes, they will land here for review."
        />
      ) : (
        <div className="space-y-4">
          {strategies.map((s) => {
            const proposal = proposalOf(s.proposal);
            const matchingApproval = approvals.find((a) =>
              a.title.toLowerCase().includes("strategy") ||
              a.title.toLowerCase().includes(s.title.toLowerCase().slice(0, 12)),
            );
            return (
              <article key={s.id} className="card-surface fade-up p-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <div className="mb-2 flex flex-wrap items-center gap-2">
                      <h2 className="font-display text-xl font-semibold">{s.title}</h2>
                      <Badge
                        tone={
                          s.status === "approved"
                            ? "success"
                            : s.status === "rejected"
                              ? "danger"
                              : "ai"
                        }
                      >
                        {s.status}
                      </Badge>
                      {s.status === "pending" ? (
                        <Badge tone="warning">Sample AI proposal</Badge>
                      ) : null}
                    </div>
                    <p className="text-sm text-ink-muted">{s.summary}</p>
                    {proposal.expectedLift ? (
                      <p className="mt-2 text-sm font-medium text-ai">
                        Expected · {proposal.expectedLift}
                      </p>
                    ) : null}
                    {proposal.changes?.length ? (
                      <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-ink">
                        {proposal.changes.map((c) => (
                          <li key={c}>{c}</li>
                        ))}
                      </ul>
                    ) : null}
                  </div>
                  {s.status === "pending" && matchingApproval ? (
                    <ApprovalActions
                      approvalId={matchingApproval.id}
                      strategyId={s.id}
                    />
                  ) : null}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
