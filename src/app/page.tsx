import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { getAppSession } from "@/lib/workspace";

export const dynamic = "force-dynamic";

const MODULES = [
  { href: "/dashboard", title: "Executive dashboard", blurb: "KPIs, urgency, AI strategy" },
  { href: "/inbox", title: "Unified inbox", blurb: "Threads, folders, AI reply" },
  { href: "/compose", title: "Compose", blurb: "AI-assisted outbound mail" },
  { href: "/campaigns", title: "Campaigns", blurb: "Launch, pause, measure" },
  { href: "/sequences", title: "Sequences", blurb: "Multi-step outreach builder" },
  { href: "/pipeline", title: "Leads & pipeline", blurb: "Board stages and deal value" },
  { href: "/contacts", title: "Contact database", blurb: "People, scores, history" },
  { href: "/import", title: "Bulk import", blurb: "CSV map → progress → results" },
  { href: "/ai/personalization", title: "AI personalization", blurb: "Voice personas studio" },
  { href: "/ai/strategy", title: "AI strategy center", blurb: "Proposals and approvals" },
  { href: "/intelligence", title: "Monthly intelligence", blurb: "Reports and experiments" },
  { href: "/accounts", title: "Email accounts", blurb: "Connected sending mailboxes" },
  { href: "/domains", title: "Domains", blurb: "SPF / DKIM / DMARC status" },
  { href: "/deliverability", title: "Deliverability", blurb: "Health center" },
  { href: "/analytics", title: "Analytics", blurb: "Funnels and campaign reports" },
  { href: "/team", title: "Team", blurb: "Members and invites" },
  { href: "/permissions", title: "Permissions", blurb: "Role matrix" },
  { href: "/compliance", title: "Safeguards", blurb: "Suppressions and audit log" },
  { href: "/settings", title: "Settings", blurb: "Sending and integrations" },
  { href: "/notifications", title: "Notifications", blurb: "Alerts and approval queue" },
  { href: "/onboarding", title: "Workspace setup", blurb: "Multi-step onboarding" },
  { href: "/search", title: "Search", blurb: "Contacts, threads, campaigns" },
] as const;

export default async function HomePage() {
  const session = await getAppSession();
  if (session) redirect("/dashboard");

  return (
    <div className="bg-atmosphere min-h-screen">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <div className="flex items-center gap-2">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-brand text-sm font-bold text-white shadow-soft">
            Ae
          </span>
          <div>
            <div className="text-lg font-semibold tracking-tight">Aether</div>
            <div className="text-xs text-ink-faint">AI Email</div>
          </div>
        </div>
        <Link
          href="/onboarding"
          className="rounded-xl bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-strong"
        >
          Get started
        </Link>
      </header>

      <main className="mx-auto max-w-6xl px-6 pb-20 pt-10">
        <section className="fade-up max-w-3xl">
          <p className="mb-4 text-sm font-semibold uppercase tracking-[0.14em] text-brand">
            Aether
          </p>
          <h1 className="font-display text-5xl font-semibold leading-[1.05] tracking-tight text-ink sm:text-6xl">
            Full AI email workspace — every module, not a one-page demo.
          </h1>
          <p className="mt-5 max-w-2xl text-lg text-ink-muted">
            Campaigns, sequences, inbox, pipeline, contacts, AI studio, deliverability,
            analytics, team, permissions, and compliance — all wired and usable.
          </p>
          <div className="mt-8">
            <Link
              href="/onboarding"
              className="inline-flex items-center gap-2 rounded-xl bg-brand px-5 py-3 text-sm font-semibold text-white hover:bg-brand-strong"
            >
              Launch workspace
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </section>

        <section className="mt-14">
          <div className="mb-4 flex items-end justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl font-semibold tracking-tight">
                Product modules
              </h2>
              <p className="mt-1 text-sm text-ink-muted">
                {MODULES.length} surfaces from the AI Email product design — click any to open.
              </p>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {MODULES.map((mod) => (
              <Link
                key={mod.href}
                href={mod.href}
                className="card-surface group flex items-start justify-between gap-3 p-4 transition hover:border-brand/30"
              >
                <div>
                  <div className="font-medium text-brand group-hover:text-brand-strong">
                    {mod.title}
                  </div>
                  <p className="mt-1 text-sm text-ink-muted">{mod.blurb}</p>
                </div>
                <span className="text-ink-faint transition group-hover:text-brand">→</span>
              </Link>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
