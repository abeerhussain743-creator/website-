"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  BarChart3,
  Bell,
  Bot,
  Building2,
  Contact,
  Gauge,
  Inbox,
  LayoutDashboard,
  Mail,
  Megaphone,
  Route,
  Search,
  Settings,
  Shield,
  Sparkles,
  Target,
  Upload,
  Users,
  Workflow,
} from "lucide-react";
import { cn, initials } from "@/lib/format";
import type { ReactNode } from "react";

const nav = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/inbox", label: "Inbox", icon: Inbox },
  { href: "/compose", label: "Compose", icon: Mail },
  { href: "/campaigns", label: "Campaigns", icon: Megaphone },
  { href: "/sequences", label: "Sequences", icon: Workflow },
  { href: "/pipeline", label: "Pipeline", icon: Target },
  { href: "/contacts", label: "Contacts", icon: Contact },
  { href: "/import", label: "Import", icon: Upload },
  { href: "/ai/personalization", label: "AI Studio", icon: Sparkles },
  { href: "/ai/strategy", label: "Strategy", icon: Bot },
  { href: "/intelligence", label: "Intelligence", icon: Gauge },
  { href: "/accounts", label: "Accounts", icon: Mail },
  { href: "/domains", label: "Domains", icon: Building2 },
  { href: "/deliverability", label: "Deliverability", icon: Activity },
  { href: "/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/team", label: "Team", icon: Users },
  { href: "/permissions", label: "Permissions", icon: Shield },
  { href: "/compliance", label: "Compliance", icon: Route },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function AppShell({
  children,
  workspaceName,
  viewerName,
  viewerEmail,
  simulated,
  unreadNotifications = 0,
}: {
  children: ReactNode;
  workspaceName: string;
  viewerName: string;
  viewerEmail: string;
  simulated?: boolean;
  unreadNotifications?: number;
}) {
  const pathname = usePathname();

  return (
    <div className="bg-app-mesh min-h-screen text-ink">
      <div className="mx-auto flex min-h-screen max-w-[1600px]">
        <aside className="sticky top-0 hidden h-screen w-[248px] shrink-0 flex-col border-r border-line bg-white/80 px-3 py-4 backdrop-blur md:flex">
          <Link href="/dashboard" className="mb-5 flex items-center gap-2 px-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand text-sm font-bold text-white">
              Ae
            </span>
            <div>
              <div className="text-sm font-semibold tracking-tight">Aether</div>
              <div className="text-[11px] text-ink-faint">AI Email</div>
            </div>
          </Link>

          <div className="mb-3 px-2">
            <Link
              href="/search"
              className="flex items-center gap-2 rounded-xl border border-line bg-slate-50 px-3 py-2 text-sm text-ink-faint hover:border-line-strong"
            >
              <Search className="h-4 w-4" />
              Search workspace
            </Link>
          </div>

          <nav className="scroll-thin flex-1 space-y-0.5 overflow-y-auto pb-4">
            {nav.map((item) => {
              const active =
                pathname === item.href || pathname.startsWith(`${item.href}/`);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm transition",
                    active
                      ? "bg-brand-soft font-medium text-brand"
                      : "text-ink-muted hover:bg-slate-50 hover:text-ink",
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="mt-auto rounded-xl border border-line bg-slate-50 p-3">
            <div className="text-[11px] uppercase tracking-[0.08em] text-ink-faint">
              Workspace
            </div>
            <div className="mt-1 truncate text-sm font-medium">{workspaceName}</div>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-line bg-white/80 px-4 py-3 backdrop-blur sm:px-6">
            <div className="flex items-center gap-3 md:hidden">
              <span className="font-semibold">Aether</span>
              <div className="flex max-w-[55vw] gap-1 overflow-x-auto text-xs text-ink-muted">
                {[
                  ["/dashboard", "Home"],
                  ["/inbox", "Inbox"],
                  ["/campaigns", "Campaigns"],
                  ["/pipeline", "Pipeline"],
                  ["/compose", "Compose"],
                ].map(([href, label]) => (
                  <Link
                    key={href}
                    href={href}
                    className={cn(
                      "whitespace-nowrap rounded-lg px-2 py-1",
                      pathname.startsWith(href) ? "bg-brand-soft text-brand" : "hover:bg-slate-50",
                    )}
                  >
                    {label}
                  </Link>
                ))}
              </div>
            </div>
            <div className="hidden text-sm text-ink-muted md:block">
              Sales engagement, governed AI, deliverability — one workspace.
            </div>
            <div className="flex items-center gap-2">
              {simulated ? (
                <span className="rounded-full bg-ai-soft px-2 py-1 text-[11px] font-semibold text-ai">
                  Sample viewer
                </span>
              ) : null}
              <Link
                href="/notifications"
                className="relative rounded-xl border border-line bg-white p-2 text-ink-muted hover:text-ink"
              >
                <Bell className="h-4 w-4" />
                {unreadNotifications > 0 ? (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand px-1 text-[10px] text-white">
                    {unreadNotifications}
                  </span>
                ) : null}
              </Link>
              <Link
                href="/settings"
                className="flex items-center gap-2 rounded-xl border border-line bg-white px-2 py-1.5"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-soft text-xs font-semibold text-brand">
                  {initials(viewerName)}
                </span>
                <div className="hidden pr-1 sm:block">
                  <div className="text-xs font-medium leading-tight">{viewerName}</div>
                  <div className="text-[11px] text-ink-faint">{viewerEmail}</div>
                </div>
              </Link>
            </div>
          </header>

          <main className="flex-1 px-4 py-5 sm:px-6 sm:py-6">{children}</main>
        </div>
      </div>
    </div>
  );
}
