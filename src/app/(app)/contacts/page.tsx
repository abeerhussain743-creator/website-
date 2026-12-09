import Link from "next/link";
import { redirect } from "next/navigation";
import { ContactForm } from "@/components/contacts/ContactForm";
import { Badge, EmptyState, Input, PageHeader } from "@/components/ui";
import { sql } from "@/lib/db";
import { getAppSession } from "@/lib/workspace";

export const dynamic = "force-dynamic";

export default async function ContactsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const session = await getAppSession();
  if (!session) redirect("/");
  const { q } = await searchParams;
  const query = (q || "").trim();

  const contacts = query
    ? await sql<{
        id: string;
        email: string;
        first_name: string | null;
        last_name: string | null;
        company: string | null;
        title: string | null;
        lead_score: number;
        status: string;
        tags: string[];
      }>(
        `select id, email, first_name, last_name, company, title, lead_score, status, tags
         from contacts
         where workspace_id = $1 and (
           email ilike $2 or company ilike $2 or first_name ilike $2 or last_name ilike $2
         )
         order by lead_score desc, created_at desc
         limit 100`,
        [session.workspace.id, `%${query}%`],
      )
    : await sql<{
        id: string;
        email: string;
        first_name: string | null;
        last_name: string | null;
        company: string | null;
        title: string | null;
        lead_score: number;
        status: string;
        tags: string[];
      }>(
        `select id, email, first_name, last_name, company, title, lead_score, status, tags
         from contacts where workspace_id = $1
         order by lead_score desc, created_at desc
         limit 100`,
        [session.workspace.id],
      );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Contacts"
        description="People and accounts in your outreach graph."
      />

      <form className="max-w-md">
        <Input
          name="q"
          defaultValue={query}
          placeholder="Search name, email, company…"
        />
      </form>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          {contacts.length === 0 ? (
            <EmptyState
              title="No contacts"
              description={query ? "Try a different search." : "Add your first contact."}
            />
          ) : (
            <div className="card-surface overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="border-b border-line text-xs uppercase tracking-wide text-ink-faint">
                  <tr>
                    <th className="px-4 py-3 font-medium">Name</th>
                    <th className="px-4 py-3 font-medium">Company</th>
                    <th className="px-4 py-3 font-medium">Score</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {contacts.map((c) => {
                    const name =
                      [c.first_name, c.last_name].filter(Boolean).join(" ") || c.email;
                    return (
                      <tr key={c.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3">
                          <Link href={`/contacts/${c.id}`} className="font-medium hover:text-brand">
                            {name}
                          </Link>
                          <div className="text-xs text-ink-faint">{c.email}</div>
                        </td>
                        <td className="px-4 py-3 text-ink-muted">
                          {c.company || "—"}
                          {c.title ? (
                            <div className="text-xs text-ink-faint">{c.title}</div>
                          ) : null}
                        </td>
                        <td className="px-4 py-3 font-medium">{c.lead_score}</td>
                        <td className="px-4 py-3">
                          <Badge tone={c.status === "active" ? "success" : "danger"}>
                            {c.status}
                          </Badge>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
        <ContactForm />
      </div>
    </div>
  );
}
