import { redirect } from "next/navigation";
import Link from "next/link";
import { ApprovalActions } from "@/components/approvals/ApprovalActions";
import { Badge, EmptyState, PageHeader } from "@/components/ui";
import { sql } from "@/lib/db";
import { getAppSession } from "@/lib/workspace";

export const dynamic = "force-dynamic";

export default async function NotificationsPage() {
  const session = await getAppSession();
  if (!session) redirect("/");
  const ws = session.workspace.id;

  await sql(
    `update notifications set read = true
     where workspace_id = $1 and user_sub = $2 and read = false`,
    [ws, session.viewer.sub],
  );

  const notifications = await sql<{
    id: string;
    title: string;
    body: string;
    kind: string;
    href: string | null;
    read: boolean;
    created_at: string;
  }>(
    `select id, title, body, kind, href, read, created_at::text
     from notifications
     where workspace_id = $1 and user_sub = $2
     order by created_at desc
     limit 50`,
    [ws, session.viewer.sub],
  );

  const approvals = await sql<{
    id: string;
    title: string;
    description: string;
    status: string;
    requester_name: string | null;
    created_at: string;
  }>(
    `select id, title, description, status, requester_name, created_at::text
     from approvals where workspace_id = $1
     order by case status when 'pending' then 0 else 1 end, created_at desc`,
    [ws],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifications"
        description="Alerts and approvals waiting on your workspace."
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card-surface p-5">
          <h2 className="mb-4 font-display text-xl font-semibold">Inbox</h2>
          {notifications.length === 0 ? (
            <EmptyState title="All clear" description="No notifications right now." />
          ) : (
            <ul className="divide-y divide-line">
              {notifications.map((n) => (
                <li key={n.id} className="py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{n.title}</span>
                    <Badge
                      tone={
                        n.kind === "approval"
                          ? "ai"
                          : n.kind === "warning"
                            ? "warning"
                            : n.kind === "success"
                              ? "success"
                              : "neutral"
                      }
                    >
                      {n.kind}
                    </Badge>
                  </div>
                  <p className="mt-1 text-sm text-ink-muted">{n.body}</p>
                  <div className="mt-1 flex items-center gap-3 text-xs text-ink-faint">
                    <time>{new Date(n.created_at).toLocaleString()}</time>
                    {n.href ? (
                      <Link href={n.href} className="text-brand hover:underline">
                        Open
                      </Link>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card-surface p-5">
          <h2 className="mb-4 font-display text-xl font-semibold">Approvals queue</h2>
          {approvals.length === 0 ? (
            <EmptyState title="No approvals" description="Pending reviews will show here." />
          ) : (
            <ul className="space-y-4">
              {approvals.map((a) => (
                <li key={a.id} className="rounded-xl border border-line p-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium">{a.title}</span>
                        <Badge
                          tone={
                            a.status === "approved"
                              ? "success"
                              : a.status === "rejected"
                                ? "danger"
                                : "warning"
                          }
                        >
                          {a.status}
                        </Badge>
                      </div>
                      <p className="mt-1 text-sm text-ink-muted">{a.description}</p>
                      <p className="mt-1 text-xs text-ink-faint">
                        {a.requester_name || "System"} ·{" "}
                        {new Date(a.created_at).toLocaleString()}
                      </p>
                    </div>
                    {a.status === "pending" ? (
                      <ApprovalActions approvalId={a.id} />
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
