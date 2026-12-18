import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ReplyComposer } from "@/components/inbox/ReplyComposer";
import { ThreadActions } from "@/components/inbox/ThreadActions";
import { Badge, Button, PageHeader } from "@/components/ui";
import { cn, initials } from "@/lib/format";
import { sql } from "@/lib/db";
import { getAppSession } from "@/lib/workspace";

export const dynamic = "force-dynamic";

export default async function ThreadDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getAppSession();
  if (!session) redirect("/");
  const { id } = await params;

  const threads = await sql<{
    id: string;
    subject: string;
    priority: string;
    status: string;
    folder: string;
    ai_summary: string | null;
    contact_id: string | null;
    first_name: string | null;
    last_name: string | null;
    company: string | null;
    email: string | null;
  }>(
    `select t.id, t.subject, t.priority, t.status, t.folder, t.ai_summary, t.contact_id,
            c.first_name, c.last_name, c.company, c.email
     from threads t
     left join contacts c on c.id = t.contact_id
     where t.id = $1 and t.workspace_id = $2`,
    [id, session.workspace.id],
  );
  const thread = threads[0];
  if (!thread) notFound();

  await sql(
    `update threads set unread = false where id = $1 and workspace_id = $2`,
    [id, session.workspace.id],
  );

  const messages = await sql<{
    id: string;
    direction: string;
    from_email: string;
    from_name: string | null;
    body_text: string;
    sent_at: string;
  }>(
    `select id, direction, from_email, from_name, body_text, sent_at::text
     from messages where thread_id = $1 and workspace_id = $2
     order by sent_at asc`,
    [id, session.workspace.id],
  );

  const contactName =
    [thread.first_name, thread.last_name].filter(Boolean).join(" ") ||
    thread.email ||
    "Contact";

  return (
    <div className="space-y-5">
      <PageHeader
        title={thread.subject}
        description={`${contactName}${thread.company ? ` · ${thread.company}` : ""}`}
        actions={
          <>
            <Badge tone={thread.priority === "urgent" ? "danger" : "brand"}>
              {thread.priority}
            </Badge>
            <Badge tone="neutral">{thread.folder}</Badge>
            <ThreadActions
              threadId={thread.id}
              folder={thread.folder}
              status={thread.status}
            />
            <Link href="/inbox">
              <Button variant="secondary">Back</Button>
            </Link>
          </>
        }
      />

      {thread.ai_summary ? (
        <div className="card-surface fade-up border-ai/15 bg-ai-soft/40 p-4">
          <div className="text-xs font-semibold uppercase tracking-[0.08em] text-ai">
            AI summary
          </div>
          <p className="mt-1 text-sm text-ink">{thread.ai_summary}</p>
        </div>
      ) : null}

      <div className="space-y-3">
        {messages.map((m, i) => {
          const outbound = m.direction === "outbound";
          return (
            <div
              key={m.id}
              className={cn(
                "card-surface fade-up p-4",
                outbound ? "ml-0 sm:ml-8" : "mr-0 sm:mr-8",
                i === 0 && "fade-up-delay-1",
              )}
            >
              <div className="mb-2 flex items-center gap-2">
                <span
                  className={cn(
                    "flex h-8 w-8 items-center justify-center rounded-full text-xs font-semibold",
                    outbound ? "bg-brand-soft text-brand" : "bg-slate-100 text-ink-muted",
                  )}
                >
                  {initials(m.from_name || m.from_email)}
                </span>
                <div>
                  <div className="text-sm font-medium">
                    {m.from_name || m.from_email}
                    <span className="ml-2 text-xs font-normal text-ink-faint">
                      {outbound ? "You" : "Inbound"}
                    </span>
                  </div>
                  <div className="text-xs text-ink-faint">
                    {new Date(m.sent_at).toLocaleString()}
                  </div>
                </div>
              </div>
              <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-ink">
                {m.body_text}
              </pre>
            </div>
          );
        })}
      </div>

      <ReplyComposer
        threadId={thread.id}
        toEmail={thread.email || undefined}
        toName={contactName}
        company={thread.company || undefined}
        subject={thread.subject}
      />
    </div>
  );
}
