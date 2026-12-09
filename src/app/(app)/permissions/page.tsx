import { redirect } from "next/navigation";
import { Badge, PageHeader } from "@/components/ui";
import { cn } from "@/lib/format";
import { getAppSession } from "@/lib/workspace";

export const dynamic = "force-dynamic";

const ROLES = ["owner", "admin", "member", "viewer"] as const;

const MATRIX: { capability: string; owner: boolean; admin: boolean; member: boolean; viewer: boolean }[] = [
  { capability: "View dashboard & analytics", owner: true, admin: true, member: true, viewer: true },
  { capability: "Read inbox & contacts", owner: true, admin: true, member: true, viewer: true },
  { capability: "Send replies & compose", owner: true, admin: true, member: true, viewer: false },
  { capability: "Create campaigns & sequences", owner: true, admin: true, member: true, viewer: false },
  { capability: "Import contacts", owner: true, admin: true, member: true, viewer: false },
  { capability: "Move pipeline deals", owner: true, admin: true, member: true, viewer: false },
  { capability: "Connect email accounts", owner: true, admin: true, member: true, viewer: false },
  { capability: "Manage suppressions", owner: true, admin: true, member: false, viewer: false },
  { capability: "Approve AI strategies", owner: true, admin: true, member: false, viewer: false },
  { capability: "Edit workspace settings", owner: true, admin: true, member: false, viewer: false },
  { capability: "Manage team & roles", owner: true, admin: false, member: false, viewer: false },
  { capability: "Delete workspace", owner: true, admin: false, member: false, viewer: false },
];

export default async function PermissionsPage() {
  const session = await getAppSession();
  if (!session) redirect("/");

  return (
    <div className="space-y-6">
      <PageHeader
        title="Permissions"
        description="Role matrix for owners, admins, members, and viewers."
        actions={<Badge tone="brand">Your role · {session.workspace.role}</Badge>}
      />

      <div className="card-surface overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="border-b border-line text-xs uppercase tracking-wide text-ink-faint">
            <tr>
              <th className="px-4 py-3 font-medium">Capability</th>
              {ROLES.map((role) => (
                <th key={role} className="px-4 py-3 font-medium capitalize">
                  {role}
                  {session.workspace.role === role ? (
                    <span className="ml-1 text-brand">(you)</span>
                  ) : null}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {MATRIX.map((row) => (
              <tr key={row.capability} className="hover:bg-slate-50">
                <td className="px-4 py-3 font-medium text-ink">{row.capability}</td>
                {ROLES.map((role) => {
                  const allowed = row[role];
                  return (
                    <td key={role} className="px-4 py-3">
                      <span
                        className={cn(
                          "inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold",
                          allowed
                            ? "bg-success-soft text-success"
                            : "bg-slate-100 text-ink-faint",
                        )}
                      >
                        {allowed ? "Y" : "—"}
                      </span>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
