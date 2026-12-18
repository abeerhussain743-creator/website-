import { redirect } from "next/navigation";
import { InviteForm } from "@/components/team/InviteForm";
import { MemberActions } from "@/components/team/MemberActions";
import { Badge, EmptyState, PageHeader } from "@/components/ui";
import { initials } from "@/lib/format";
import { sql } from "@/lib/db";
import { getAppSession } from "@/lib/workspace";

export const dynamic = "force-dynamic";

function roleTone(role: string) {
  if (role === "owner") return "brand" as const;
  if (role === "admin") return "ai" as const;
  if (role === "viewer") return "neutral" as const;
  return "success" as const;
}

export default async function TeamPage() {
  const session = await getAppSession();
  if (!session) redirect("/");

  const members = await sql<{
    id: string;
    name: string;
    email: string;
    role: string;
    status: string;
    created_at: string;
  }>(
    `select id, name, email, role, status, created_at::text
     from workspace_members where workspace_id = $1
     order by case role when 'owner' then 0 when 'admin' then 1 when 'member' then 2 else 3 end,
              created_at asc`,
    [session.workspace.id],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Team"
        description={`People with access to ${session.workspace.name}.`}
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          {members.length === 0 ? (
            <EmptyState title="No members" description="Invite teammates to collaborate." />
          ) : (
            <ul className="card-surface divide-y divide-line">
              {members.map((m) => (
                <li key={m.id} className="flex items-center gap-3 px-4 py-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-soft text-sm font-semibold text-brand">
                    {initials(m.name)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">
                      {m.name}
                      {m.email === session.viewer.email ? (
                        <span className="ml-2 text-xs font-normal text-ink-faint">you</span>
                      ) : null}
                    </div>
                    <div className="truncate text-xs text-ink-faint">{m.email}</div>
                  </div>
                  <Badge tone={roleTone(m.role)}>{m.role}</Badge>
                  <Badge tone={m.status === "active" ? "success" : "warning"}>{m.status}</Badge>
                  <MemberActions
                    memberId={m.id}
                    role={m.role}
                    status={m.status}
                    canManage={session.workspace.role === "owner"}
                  />
                </li>
              ))}
            </ul>
          )}
        </div>
        {session.workspace.role === "owner" ? <InviteForm /> : null}
      </div>
    </div>
  );
}
