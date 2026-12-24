import { redirect } from "next/navigation";
import { PersonaForm } from "@/components/ai/PersonaForm";
import { Badge, EmptyState, PageHeader } from "@/components/ui";
import { sql } from "@/lib/db";
import { getAppSession } from "@/lib/workspace";

export const dynamic = "force-dynamic";

export default async function PersonalizationPage() {
  const session = await getAppSession();
  if (!session) redirect("/");

  const personas = await sql<{
    id: string;
    name: string;
    voice: string;
    sample_output: string | null;
    status: string;
    created_at: string;
  }>(
    `select id, name, voice, sample_output, status, created_at::text
     from ai_personas where workspace_id = $1
     order by created_at desc`,
    [session.workspace.id],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Studio"
        description="Personas that steer tone, length, and brand voice for drafts."
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-3 lg:col-span-2">
          {personas.length === 0 ? (
            <EmptyState
              title="No personas"
              description="Create a voice profile for executive, founder, or SDR styles."
            />
          ) : (
            personas.map((p) => (
              <article key={p.id} className="card-surface fade-up p-5">
                <div className="mb-2 flex items-center gap-2">
                  <h2 className="font-display text-xl font-semibold">{p.name}</h2>
                  <Badge tone="ai">{p.status}</Badge>
                </div>
                <p className="text-sm text-ink-muted">{p.voice}</p>
                {p.sample_output ? (
                  <blockquote className="mt-3 rounded-xl border border-line bg-slate-50 px-3 py-2 text-sm italic text-ink">
                    {p.sample_output}
                  </blockquote>
                ) : null}
              </article>
            ))
          )}
        </div>
        <PersonaForm />
      </div>
    </div>
  );
}
