import { redirect } from "next/navigation";
import { CsvImportForm } from "@/components/import/CsvImportForm";
import { Badge, EmptyState, PageHeader } from "@/components/ui";
import { sql } from "@/lib/db";
import { getAppSession } from "@/lib/workspace";

export const dynamic = "force-dynamic";

export default async function ImportPage() {
  const session = await getAppSession();
  if (!session) redirect("/");

  const imports = await sql<{
    id: string;
    filename: string;
    status: string;
    total_rows: number;
    success_rows: number;
    error_rows: number;
    created_at: string;
    completed_at: string | null;
  }>(
    `select id, filename, status, total_rows, success_rows, error_rows,
            created_at::text, completed_at::text
     from imports where workspace_id = $1
     order by created_at desc limit 20`,
    [session.workspace.id],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Import"
        description="Paste CSV rows, map columns, and create up to 200 contacts per run."
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <CsvImportForm />
        <section className="card-surface p-5">
          <h2 className="mb-4 font-display text-xl font-semibold">Past imports</h2>
          {imports.length === 0 ? (
            <EmptyState title="No imports yet" description="Completed runs will appear here." />
          ) : (
            <ul className="divide-y divide-line">
              {imports.map((row) => (
                <li key={row.id} className="flex items-start justify-between gap-3 py-3">
                  <div>
                    <div className="font-medium">{row.filename}</div>
                    <div className="text-xs text-ink-faint">
                      {row.success_rows}/{row.total_rows} ok · {row.error_rows} skipped ·{" "}
                      {new Date(row.created_at).toLocaleString()}
                    </div>
                  </div>
                  <Badge tone={row.status === "completed" ? "success" : "warning"}>
                    {row.status}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
