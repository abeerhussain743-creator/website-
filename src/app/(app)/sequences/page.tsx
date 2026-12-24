import Link from "next/link";
import { redirect } from "next/navigation";
import { SequenceStatusButton } from "@/components/sequences/SequenceStatusButton";
import { Badge, Button, EmptyState, PageHeader } from "@/components/ui";
import { sql } from "@/lib/db";
import { getAppSession } from "@/lib/workspace";

export const dynamic = "force-dynamic";

export default async function SequencesPage() {
  const session = await getAppSession();
  if (!session) redirect("/");

  const sequences = await sql<{
    id: string;
    name: string;
    status: string;
    campaign_name: string | null;
    created_at: string;
  }>(
    `select s.id, s.name, s.status, c.name as campaign_name, s.created_at::text
     from sequences s
     left join campaigns c on c.id = s.campaign_id
     where s.workspace_id = $1
     order by s.created_at desc`,
    [session.workspace.id],
  );

  const steps = await sql<{
    sequence_id: string;
    position: number;
    step_type: string;
    subject: string | null;
    wait_days: number | null;
  }>(
    `select ss.sequence_id, ss.position, ss.step_type, ss.subject, ss.wait_days
     from sequence_steps ss
     join sequences s on s.id = ss.sequence_id
     where s.workspace_id = $1
     order by ss.sequence_id, ss.position`,
    [session.workspace.id],
  );

  const stepsBySeq = new Map<string, typeof steps>();
  for (const step of steps) {
    const list = stepsBySeq.get(step.sequence_id) || [];
    list.push(step);
    stepsBySeq.set(step.sequence_id, list);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Sequences"
        description="Multi-touch cadences with email, wait, and task steps."
        actions={
          <Link href="/sequences/new">
            <Button>New sequence</Button>
          </Link>
        }
      />

      {sequences.length === 0 ? (
        <EmptyState
          title="No sequences yet"
          description="Build a cadence to automate follow-ups."
          action={
            <Link href="/sequences/new">
              <Button>Create sequence</Button>
            </Link>
          }
        />
      ) : (
        <div className="space-y-4">
          {sequences.map((seq) => {
            const seqSteps = stepsBySeq.get(seq.id) || [];
            return (
              <article key={seq.id} className="card-surface fade-up p-5">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-xl font-semibold">{seq.name}</h2>
                    <Badge tone={seq.status === "active" ? "success" : "neutral"}>
                      {seq.status}
                    </Badge>
                    {seq.campaign_name ? (
                      <span className="text-xs text-ink-faint">
                        Campaign · {seq.campaign_name}
                      </span>
                    ) : null}
                  </div>
                  <SequenceStatusButton sequenceId={seq.id} status={seq.status} />
                </div>
                <ol className="space-y-2">
                  {seqSteps.map((step) => (
                    <li
                      key={`${seq.id}-${step.position}`}
                      className="flex items-start gap-3 rounded-xl border border-line bg-slate-50/80 px-3 py-2"
                    >
                      <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-soft text-xs font-semibold text-brand">
                        {step.position + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="text-sm font-medium capitalize">
                          {step.step_type}
                          {step.step_type === "wait" && step.wait_days != null
                            ? ` · ${step.wait_days} day${step.wait_days === 1 ? "" : "s"}`
                            : ""}
                        </div>
                        {step.subject ? (
                          <div className="truncate text-xs text-ink-muted">{step.subject}</div>
                        ) : null}
                      </div>
                    </li>
                  ))}
                </ol>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
