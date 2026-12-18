import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ContactStatusForm } from "@/components/contacts/ContactStatusForm";
import { Badge, Button, EmptyState, PageHeader, Stat } from "@/components/ui";
import { money } from "@/lib/format";
import { sql } from "@/lib/db";
import { getAppSession } from "@/lib/workspace";

export const dynamic = "force-dynamic";

export default async function ContactDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getAppSession();
  if (!session) redirect("/");
  const { id } = await params;
  const ws = session.workspace.id;

  const rows = await sql<{
    id: string;
    email: string;
    first_name: string | null;
    last_name: string | null;
    company: string | null;
    title: string | null;
    phone: string | null;
    status: string;
    lead_score: number;
    tags: string[];
    last_contacted_at: string | null;
  }>(
    `select id, email, first_name, last_name, company, title, phone, status, lead_score, tags,
            last_contacted_at::text
     from contacts where id = $1 and workspace_id = $2`,
    [id, ws],
  );
  const contact = rows[0];
  if (!contact) notFound();

  const name =
    [contact.first_name, contact.last_name].filter(Boolean).join(" ") || contact.email;

  const threads = await sql<{
    id: string;
    subject: string;
    priority: string;
    folder: string;
    last_message_at: string;
  }>(
    `select id, subject, priority, folder, last_message_at::text
     from threads where workspace_id = $1 and contact_id = $2
     order by last_message_at desc limit 20`,
    [ws, id],
  );

  const deals = await sql<{
    id: string;
    title: string;
    value_cents: number;
    stage_name: string | null;
  }>(
    `select d.id, d.title, d.value_cents, ps.name as stage_name
     from deals d
     left join pipeline_stages ps on ps.id = d.stage_id
     where d.workspace_id = $1 and d.contact_id = $2
     order by d.updated_at desc`,
    [ws, id],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title={name}
        description={`${contact.email}${contact.company ? ` · ${contact.company}` : ""}`}
        actions={
          <>
            <Badge tone={contact.status === "active" ? "success" : "danger"}>
              {contact.status}
            </Badge>
            <Link href="/contacts">
              <Button variant="secondary">All contacts</Button>
            </Link>
            <Link href="/compose">
              <Button>Email</Button>
            </Link>
          </>
        }
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Lead score" value={String(contact.lead_score)} tone="ai" />
        <Stat label="Threads" value={String(threads.length)} />
        <Stat
          label="Deal value"
          value={money(deals.reduce((s, d) => s + d.value_cents, 0))}
          tone="success"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <section className="card-surface p-5 lg:col-span-1">
          <h2 className="mb-3 font-display text-lg font-semibold">Profile</h2>
          <dl className="space-y-2 text-sm">
            <div>
              <dt className="text-xs text-ink-faint">Title</dt>
              <dd>{contact.title || "—"}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-faint">Phone</dt>
              <dd>{contact.phone || "—"}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-faint">Last contacted</dt>
              <dd>
                {contact.last_contacted_at
                  ? new Date(contact.last_contacted_at).toLocaleString()
                  : "—"}
              </dd>
            </div>
            <div>
              <dt className="mb-1 text-xs text-ink-faint">Tags</dt>
              <dd className="flex flex-wrap gap-1">
                {(contact.tags || []).length === 0 ? (
                  <span>—</span>
                ) : (
                  contact.tags.map((tag) => (
                    <Badge key={tag} tone="brand">
                      {tag}
                    </Badge>
                  ))
                )}
              </dd>
            </div>
          </dl>
          <ContactStatusForm
            contactId={contact.id}
            status={contact.status}
            leadScore={contact.lead_score}
          />
        </section>

        <section className="card-surface p-5">
          <h2 className="mb-3 font-display text-lg font-semibold">Threads</h2>
          {threads.length === 0 ? (
            <EmptyState title="No threads" description="Email this contact to start a thread." />
          ) : (
            <ul className="divide-y divide-line">
              {threads.map((t) => (
                <li key={t.id} className="py-2.5">
                  <Link href={`/inbox/${t.id}`} className="font-medium hover:text-brand">
                    {t.subject}
                  </Link>
                  <div className="text-xs text-ink-faint">
                    {t.folder} · {t.priority} ·{" "}
                    {new Date(t.last_message_at).toLocaleDateString()}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card-surface p-5">
          <h2 className="mb-3 font-display text-lg font-semibold">Deals</h2>
          {deals.length === 0 ? (
            <EmptyState title="No deals" description="Pipeline opportunities linked to this contact." />
          ) : (
            <ul className="divide-y divide-line">
              {deals.map((d) => (
                <li key={d.id} className="flex items-center justify-between gap-2 py-2.5">
                  <div>
                    <div className="font-medium">{d.title}</div>
                    <div className="text-xs text-ink-faint">{d.stage_name || "—"}</div>
                  </div>
                  <div className="text-sm font-semibold text-brand">{money(d.value_cents)}</div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
