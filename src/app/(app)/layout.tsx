import { redirect } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { sql } from "@/lib/db";
import { getAppSession } from "@/lib/workspace";

export const dynamic = "force-dynamic";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getAppSession();
  if (!session) redirect("/");

  const unread = await sql<{ count: string }>(
    `select count(*)::text as count from notifications
     where workspace_id = $1 and user_sub = $2 and read = false`,
    [session.workspace.id, session.viewer.sub],
  );

  return (
    <AppShell
      workspaceName={session.workspace.name}
      viewerName={session.viewer.name}
      viewerEmail={session.viewer.email}
      simulated={session.viewer.simulated}
      unreadNotifications={Number(unread[0]?.count || 0)}
    >
      {children}
    </AppShell>
  );
}
