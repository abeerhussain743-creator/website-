import { redirect } from "next/navigation";
import { AccountStatusButton } from "@/components/accounts/AccountStatusButton";
import { ConnectAccountButton } from "@/components/accounts/ConnectAccountForm";
import { Badge, EmptyState, PageHeader } from "@/components/ui";
import { sql } from "@/lib/db";
import { getAppSession } from "@/lib/workspace";

export const dynamic = "force-dynamic";

export default async function AccountsPage() {
  const session = await getAppSession();
  if (!session) redirect("/");

  const accounts = await sql<{
    id: string;
    email: string;
    display_name: string;
    provider: string;
    status: string;
    daily_limit: number;
    sent_today: number;
    warmup_enabled: boolean;
    health_score: number;
  }>(
    `select id, email, display_name, provider, status, daily_limit, sent_today, warmup_enabled, health_score
     from email_accounts where workspace_id = $1
     order by created_at desc`,
    [session.workspace.id],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Email accounts"
        description="Sending identities, daily limits, and mailbox health. Connecting Gmail or Outlook records the mailbox here; live OAuth still needs provider credentials."
        actions={<ConnectAccountButton />}
      />

      {accounts.length === 0 ? (
        <EmptyState
          title="No accounts"
          description="Connect Gmail, Outlook, SMTP, or a demo mailbox to start sending."
        />
      ) : (
        <div className="card-surface overflow-x-auto">
          <table className="w-full min-w-[860px] text-left text-sm">
            <thead className="border-b border-line text-xs uppercase tracking-wide text-ink-faint">
              <tr>
                <th className="px-4 py-3 font-medium">Account</th>
                <th className="px-4 py-3 font-medium">Provider</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Sent today</th>
                <th className="px-4 py-3 font-medium">Health</th>
                <th className="px-4 py-3 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {accounts.map((a) => (
                <tr key={a.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <div className="font-medium">{a.display_name}</div>
                    <div className="text-xs text-ink-faint">{a.email}</div>
                  </td>
                  <td className="px-4 py-3 capitalize">{a.provider}</td>
                  <td className="px-4 py-3">
                    <Badge
                      tone={
                        a.status === "connected"
                          ? "success"
                          : a.status === "warming"
                            ? "warning"
                            : a.status === "error"
                              ? "danger"
                              : "neutral"
                      }
                    >
                      {a.status}
                    </Badge>
                    {a.warmup_enabled ? (
                      <span className="ml-2 text-xs text-ink-faint">warmup</span>
                    ) : null}
                  </td>
                  <td className="px-4 py-3">
                    {a.sent_today}/{a.daily_limit}
                  </td>
                  <td className="px-4 py-3 font-semibold text-brand">{a.health_score}%</td>
                  <td className="px-4 py-3">
                    <AccountStatusButton accountId={a.id} status={a.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
