"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Button } from "@/components/ui";

export default function RootError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Aether page error:", error.digest || error.message);
  }, [error]);

  return (
    <div className="bg-atmosphere flex min-h-screen items-center justify-center px-4">
      <div className="card-surface max-w-lg p-8 text-center">
        <p className="text-sm font-semibold uppercase tracking-[0.12em] text-brand">
          Aether
        </p>
        <h1 className="mt-3 font-display text-3xl font-semibold text-ink">
          Something went wrong
        </h1>
        <p className="mt-3 text-sm text-ink-muted">
          This page failed to load. You can retry, or go back to the workspace home.
        </p>
        {error.digest ? (
          <p className="mt-2 text-xs text-ink-faint">Ref: {error.digest}</p>
        ) : null}
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Button type="button" onClick={reset}>
            Try again
          </Button>
          <Link
            href="/dashboard"
            className="inline-flex items-center justify-center rounded-xl border border-line bg-white px-3.5 py-2 text-sm font-medium text-ink hover:bg-slate-50"
          >
            Open dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
