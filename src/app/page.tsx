import Link from "next/link";
import { ArrowRight, ShieldCheck, Sparkles, Workflow } from "lucide-react";
import { getAppSession } from "@/lib/workspace";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const session = await getAppSession();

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
        <div className="flex items-center gap-3">
          {session ? (
            <Link
              href="/dashboard"
              className="rounded-xl bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-strong"
            >
              Open workspace
            </Link>
          ) : (
            <Link
              href="/onboarding"
              className="rounded-xl bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-strong"
            >
              Get started
            </Link>
          )}
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl gap-10 px-6 pb-20 pt-10 lg:grid-cols-[1.15fr_0.85fr] lg:items-center lg:pt-16">
        <section className="fade-up">
          <p className="mb-4 text-sm font-semibold uppercase tracking-[0.14em] text-brand">
            Aether
          </p>
          <h1 className="font-display text-5xl font-semibold leading-[1.05] tracking-tight text-ink sm:text-6xl">
            Governed AI email for modern revenue teams.
          </h1>
          <p className="mt-5 max-w-xl text-lg text-ink-muted">
            Campaigns, sequences, unified inbox, pipeline, deliverability, and
            AI strategy — designed as one premium workspace, not a patchwork of
            tools.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href={session ? "/dashboard" : "/onboarding"}
              className="inline-flex items-center gap-2 rounded-xl bg-brand px-5 py-3 text-sm font-semibold text-white hover:bg-brand-strong"
            >
              {session ? "Continue to dashboard" : "Launch demo workspace"}
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/inbox"
              className="inline-flex items-center gap-2 rounded-xl border border-line bg-white px-5 py-3 text-sm font-semibold text-ink hover:border-line-strong"
            >
              Explore inbox
            </Link>
          </div>
          {session?.viewer.simulated ? (
            <p className="mt-4 text-xs text-ink-faint">
              Local preview uses a simulated viewer. Published private/team apps
              use your Cursor sign-in.
            </p>
          ) : null}
        </section>

        <section className="fade-up fade-up-delay-2 relative overflow-hidden rounded-[28px] border border-line bg-white p-6 shadow-soft">
          <div className="absolute -right-8 -top-8 h-40 w-40 rounded-full bg-brand-soft blur-2xl" />
          <div className="absolute -bottom-10 -left-6 h-40 w-40 rounded-full bg-ai-soft blur-2xl" />
          <div className="relative space-y-4">
            <div className="rounded-2xl border border-line bg-slate-50 p-4">
              <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-brand">
                <Sparkles className="h-4 w-4 text-ai" />
                Morning brief
              </div>
              <p className="text-sm text-ink-muted">
                6 emails need you. 2 VIP replies. AI drafted 3 responses in your
                voice.
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl border border-line p-4">
                <Workflow className="mb-2 h-4 w-4 text-brand" />
                <div className="text-sm font-semibold">Sequence builder</div>
                <p className="mt-1 text-xs text-ink-muted">
                  Multi-step outreach with waits, conditions, and approvals.
                </p>
              </div>
              <div className="rounded-2xl border border-line p-4">
                <ShieldCheck className="mb-2 h-4 w-4 text-success" />
                <div className="text-sm font-semibold">Safeguards</div>
                <p className="mt-1 text-xs text-ink-muted">
                  Suppressions, audit logs, permissions matrix, domain health.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
