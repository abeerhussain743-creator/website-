import { redirect } from "next/navigation";
import { ComposeForm } from "@/components/compose/ComposeForm";
import { PageHeader } from "@/components/ui";
import { sql } from "@/lib/db";
import { getAppSession } from "@/lib/workspace";

export const dynamic = "force-dynamic";

export default async function ComposePage() {
  const session = await getAppSession();
  if (!session) redirect("/");

  const contacts = await sql<{
    id: string;
    email: string;
    first_name: string | null;
    last_name: string | null;
    company: string | null;
  }>(
    `select id, email, first_name, last_name, company
     from contacts where workspace_id = $1 and status = 'active'
     order by lead_score desc limit 50`,
    [session.workspace.id],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Compose"
        description="Write a new outbound email with optional AI assist. Sends are stored in this workspace until a live mailbox is connected."
      />
      <ComposeForm
        contacts={contacts.map((c) => ({
          id: c.id,
          email: c.email,
          name:
            [c.first_name, c.last_name].filter(Boolean).join(" ") || c.email,
          company: c.company,
        }))}
      />
    </div>
  );
}
