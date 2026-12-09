import Link from "next/link";
import { redirect } from "next/navigation";
import { SequenceBuilder } from "@/components/sequences/SequenceBuilder";
import { Button, PageHeader } from "@/components/ui";
import { sql } from "@/lib/db";
import { getAppSession } from "@/lib/workspace";

export const dynamic = "force-dynamic";

export default async function NewSequencePage() {
  const session = await getAppSession();
  if (!session) redirect("/");

  const campaigns = await sql<{ id: string; name: string }>(
    `select id, name from campaigns where workspace_id = $1 order by created_at desc`,
    [session.workspace.id],
  );

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader
        title="New sequence"
        description="Define email and wait steps. Tokens like {{first_name}} and {{company}} are supported."
        actions={
          <Link href="/sequences">
            <Button variant="secondary">Cancel</Button>
          </Link>
        }
      />
      <SequenceBuilder campaigns={campaigns} />
    </div>
  );
}
