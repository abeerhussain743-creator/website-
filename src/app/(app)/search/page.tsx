import Link from "next/link";
import { redirect } from "next/navigation";
import { Badge, EmptyState, Input, PageHeader } from "@/components/ui";
import { sql } from "@/lib/db";
import { getAppSession } from "@/lib/workspace";

export const dynamic = "force-dynamic";

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const session = await getAppSession();
  if (!session) redirect("/");
  const { q } = await searchParams;
  const query = (q || "").trim();
  const ws = session.workspace.id;
  const like = `%${query}%`;

  const contacts = query
    ? await sql<{
        id: string;
        email: string;
        first_name: string | null;
        last_name: string | null;
        company: string | null;
      }>(
        `select id, email, first_name, last_name, company from contacts
         where workspace_id = $1 and (
           email ilike $2 or company ilike $2 or first_name ilike $2 or last_name ilike $2
         )
         order by lead_score desc limit 20`,
        [ws, like],
      )
    : [];

  const threads = query
    ? await sql<{
        id: string;
        subject: string;
        folder: string;
        priority: string;
      }>(
        `select id, subject, folder, priority from threads
         where workspace_id = $1 and (
           subject ilike $2 or coalesce(ai_summary,'') ilike $2
         )
         order by last_message_at desc limit 20`,
        [ws, like],
      )
    : [];

  const campaigns = query
    ? await sql<{
        id: string;
        name: string;
        status: string;
        goal: string | null;
      }>(
        `select id, name, status, goal from campaigns
         where workspace_id = $1 and (
           name ilike $2 or coalesce(goal,'') ilike $2
         )
         order by created_at desc limit 20`,
        [ws, like],
      )
    : [];

  const empty = query && !contacts.length && !threads.length && !campaigns.length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Search"
        description="Find contacts, threads, and campaigns across the workspace."
      />

      <form className="max-w-xl">
        <Input
          name="q"
          defaultValue={query}
          placeholder="Search…"
          autoFocus
        />
      </form>

      {!query ? (
        <EmptyState
          title="Start typing"
          description="Search by contact name, company, subject, or campaign."
        />
      ) : empty ? (
        <EmptyState title="No matches" description={`Nothing found for “${query}”.`} />
      ) : (
        <div className="grid gap-4 lg:grid-cols-3">
          <ResultSection title="Contacts">
            {contacts.map((c) => {
              const name =
                [c.first_name, c.last_name].filter(Boolean).join(" ") || c.email;
              return (
                <Link
                  key={c.id}
                  href={`/contacts/${c.id}`}
                  className="block rounded-xl px-2 py-2 hover:bg-slate-50"
                >
                  <div className="font-medium">{name}</div>
                  <div className="text-xs text-ink-faint">
                    {c.email}
                    {c.company ? ` · ${c.company}` : ""}
                  </div>
                </Link>
              );
            })}
            {contacts.length === 0 ? (
              <p className="px-2 text-sm text-ink-faint">No contacts</p>
            ) : null}
          </ResultSection>

          <ResultSection title="Threads">
            {threads.map((t) => (
              <Link
                key={t.id}
                href={`/inbox/${t.id}`}
                className="block rounded-xl px-2 py-2 hover:bg-slate-50"
              >
                <div className="font-medium">{t.subject}</div>
                <div className="mt-1 flex gap-1">
                  <Badge tone="neutral">{t.folder}</Badge>
                  <Badge tone="brand">{t.priority}</Badge>
                </div>
              </Link>
            ))}
            {threads.length === 0 ? (
              <p className="px-2 text-sm text-ink-faint">No threads</p>
            ) : null}
          </ResultSection>

          <ResultSection title="Campaigns">
            {campaigns.map((c) => (
              <Link
                key={c.id}
                href={`/campaigns/${c.id}`}
                className="block rounded-xl px-2 py-2 hover:bg-slate-50"
              >
                <div className="flex items-center gap-2">
                  <span className="font-medium">{c.name}</span>
                  <Badge tone={c.status === "active" ? "success" : "neutral"}>
                    {c.status}
                  </Badge>
                </div>
                {c.goal ? (
                  <div className="text-xs text-ink-faint">{c.goal}</div>
                ) : null}
              </Link>
            ))}
            {campaigns.length === 0 ? (
              <p className="px-2 text-sm text-ink-faint">No campaigns</p>
            ) : null}
          </ResultSection>
        </div>
      )}
    </div>
  );
}

function ResultSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="card-surface p-4">
      <h2 className="mb-3 text-sm font-semibold uppercase tracking-[0.08em] text-ink-faint">
        {title}
      </h2>
      <div className="space-y-1">{children}</div>
    </section>
  );
}
