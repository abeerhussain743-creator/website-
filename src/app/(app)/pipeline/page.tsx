import Link from "next/link";
import { redirect } from "next/navigation";
import { CreateDealForm } from "@/components/pipeline/CreateDealForm";
import { DealCard } from "@/components/pipeline/DealCard";
import { EmptyState, PageHeader, Stat } from "@/components/ui";
import { cn, money } from "@/lib/format";
import { sql } from "@/lib/db";
import { getAppSession } from "@/lib/workspace";

export const dynamic = "force-dynamic";

export default async function PipelinePage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string }>;
}) {
  const session = await getAppSession();
  if (!session) redirect("/");
  const ws = session.workspace.id;
  const { view } = await searchParams;
  const tableView = view === "table";

  const pipelines = await sql<{ id: string; name: string }>(
    `select id, name from pipelines where workspace_id = $1 order by created_at asc limit 1`,
    [ws],
  );
  const pipeline = pipelines[0];

  if (!pipeline) {
    return (
      <div>
        <PageHeader title="Pipeline" description="Deal board by stage." />
        <EmptyState title="No pipeline" description="Seed data will create a default sales pipeline." />
      </div>
    );
  }

  const stages = await sql<{ id: string; name: string; position: number; color: string }>(
    `select id, name, position, color from pipeline_stages
     where pipeline_id = $1 order by position asc`,
    [pipeline.id],
  );

  const deals = await sql<{
    id: string;
    title: string;
    value_cents: number;
    probability: number;
    owner_name: string | null;
    stage_id: string;
    contact_name: string | null;
    company: string | null;
  }>(
    `select d.id, d.title, d.value_cents, d.probability, d.owner_name, d.stage_id,
            trim(coalesce(c.first_name,'') || ' ' || coalesce(c.last_name,'')) as contact_name,
            c.company
     from deals d
     left join contacts c on c.id = d.contact_id
     where d.workspace_id = $1 and d.pipeline_id = $2
     order by d.updated_at desc`,
    [ws, pipeline.id],
  );

  const total = deals.reduce((sum, d) => sum + d.value_cents, 0);
  const stageList = stages.map((s) => ({ id: s.id, name: s.name }));

  return (
    <div className="space-y-6">
      <PageHeader
        title={pipeline.name}
        description="Move deals across stages. Values update live after each move."
        actions={
          <div className="flex gap-1 rounded-xl border border-line bg-white p-1">
            <Link
              href="/pipeline"
              className={cn(
                "rounded-lg px-3 py-1.5 text-sm",
                !tableView ? "bg-brand-soft font-medium text-brand" : "text-ink-muted",
              )}
            >
              Board
            </Link>
            <Link
              href="/pipeline?view=table"
              className={cn(
                "rounded-lg px-3 py-1.5 text-sm",
                tableView ? "bg-brand-soft font-medium text-brand" : "text-ink-muted",
              )}
            >
              Table
            </Link>
          </div>
        }
      />
      <CreateDealForm />
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Open deals" value={String(deals.length)} />
        <Stat label="Pipeline value" value={money(total)} tone="success" />
        <Stat label="Stages" value={String(stages.length)} />
      </div>

      {tableView ? (
        <div className="card-surface overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="border-b border-line text-xs uppercase tracking-wide text-ink-faint">
              <tr>
                <th className="px-4 py-3 font-medium">Deal</th>
                <th className="px-4 py-3 font-medium">Contact</th>
                <th className="px-4 py-3 font-medium">Stage</th>
                <th className="px-4 py-3 font-medium">Value</th>
                <th className="px-4 py-3 font-medium">Probability</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {deals.map((deal) => {
                const stage = stages.find((s) => s.id === deal.stage_id);
                return (
                  <tr key={deal.id}>
                    <td className="px-4 py-3 font-medium">{deal.title}</td>
                    <td className="px-4 py-3 text-ink-muted">
                      {(deal.contact_name || "").trim() || "—"}
                      {deal.company ? ` · ${deal.company}` : ""}
                    </td>
                    <td className="px-4 py-3">{stage?.name || "—"}</td>
                    <td className="px-4 py-3 font-semibold text-brand">
                      {money(deal.value_cents)}
                    </td>
                    <td className="px-4 py-3">{deal.probability}%</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
      <div className="flex gap-3 overflow-x-auto pb-2">
        {stages.map((stage) => {
          const column = deals.filter((d) => d.stage_id === stage.id);
          const colValue = column.reduce((s, d) => s + d.value_cents, 0);
          return (
            <div
              key={stage.id}
              className="card-surface flex w-[280px] shrink-0 flex-col p-3 fade-up"
            >
              <div className="mb-3 flex items-center justify-between gap-2 px-1">
                <div className="flex items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ background: stage.color }}
                  />
                  <h3 className="text-sm font-semibold">{stage.name}</h3>
                </div>
                <span className="text-xs text-ink-faint">
                  {column.length} · {money(colValue)}
                </span>
              </div>
              <div className="space-y-2">
                {column.map((deal) => (
                  <DealCard key={deal.id} deal={deal} stages={stageList} />
                ))}
                {column.length === 0 ? (
                  <p className="px-1 py-6 text-center text-xs text-ink-faint">Empty</p>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
      )}
    </div>
  );
}
