import Link from "next/link";
import { redirect } from "next/navigation";
import { Badge, EmptyState, PageHeader } from "@/components/ui";
import { cn } from "@/lib/format";
import { sql } from "@/lib/db";
import { getAppSession } from "@/lib/workspace";

export const dynamic = "force-dynamic";

const FOLDERS = ["inbox", "later", "newsletters", "receipts", "sent"] as const;
type Folder = (typeof FOLDERS)[number];

function isFolder(v: string | undefined): v is Folder {
  return !!v && (FOLDERS as readonly string[]).includes(v);
}

function priorityTone(p: string) {
  if (p === "urgent") return "danger" as const;
  if (p === "high") return "warning" as const;
  if (p === "low") return "neutral" as const;
  return "brand" as const;
}

export default async function InboxPage({
  searchParams,
}: {
  searchParams: Promise<{ folder?: string }>;
}) {
  const session = await getAppSession();
  if (!session) redirect("/");
  const params = await searchParams;
  const folder: Folder = isFolder(params.folder) ? params.folder : "inbox";

  const threads = await sql<{
    id: string;
    subject: string;
    priority: string;
    unread: boolean;
    ai_summary: string | null;
    last_message_at: string;
    contact_name: string | null;
    company: string | null;
    email: string | null;
  }>(
    `select t.id, t.subject, t.priority, t.unread, t.ai_summary, t.last_message_at::text,
            trim(coalesce(c.first_name,'') || ' ' || coalesce(c.last_name,'')) as contact_name,
            c.company, c.email
     from threads t
     left join contacts c on c.id = t.contact_id
     where t.workspace_id = $1 and t.folder = $2
     order by t.last_message_at desc
     limit 100`,
    [session.workspace.id, folder],
  );

  return (
    <div>
      <PageHeader
        title="Inbox"
        description="Unified threads across outreach, follow-ups, and routed folders."
        actions={
          <Link
            href="/compose"
            className="inline-flex items-center rounded-xl bg-brand px-3.5 py-2 text-sm font-medium text-white shadow-sm hover:bg-brand-strong"
          >
            Compose
          </Link>
        }
      />

      <div className="mb-4 flex flex-wrap gap-1 rounded-xl border border-line bg-white p-1">
        {FOLDERS.map((f) => (
          <Link
            key={f}
            href={`/inbox?folder=${f}`}
            className={cn(
              "rounded-lg px-3 py-1.5 text-sm capitalize transition",
              folder === f
                ? "bg-brand-soft font-medium text-brand"
                : "text-ink-muted hover:bg-slate-50 hover:text-ink",
            )}
          >
            {f}
          </Link>
        ))}
      </div>

      {threads.length === 0 ? (
        <EmptyState
          title={`No threads in ${folder}`}
          description="Messages routed to this folder will show up here."
        />
      ) : (
        <ul className="card-surface divide-y divide-line overflow-hidden">
          {threads.map((t, i) => (
            <li key={t.id} className={cn("fade-up", i < 4 && `fade-up-delay-${i}`)}>
              <Link
                href={`/inbox/${t.id}`}
                className={cn(
                  "flex flex-col gap-2 px-4 py-3.5 transition hover:bg-slate-50 sm:flex-row sm:items-start sm:justify-between",
                  t.unread && "bg-brand-soft/30",
                )}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {t.unread ? <span className="h-2 w-2 rounded-full bg-brand" /> : null}
                    <span className={cn("truncate text-sm", t.unread ? "font-semibold" : "font-medium")}>
                      {t.subject}
                    </span>
                    <Badge tone={priorityTone(t.priority)}>{t.priority}</Badge>
                  </div>
                  <div className="mt-1 text-xs text-ink-muted">
                    {(t.contact_name || "").trim() || t.email || "Unknown contact"}
                    {t.company ? ` · ${t.company}` : ""}
                  </div>
                  {t.ai_summary ? (
                    <p className="mt-1.5 line-clamp-2 text-sm text-ink-muted">{t.ai_summary}</p>
                  ) : null}
                </div>
                <div className="shrink-0 text-xs text-ink-faint">
                  {new Date(t.last_message_at).toLocaleString()}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
