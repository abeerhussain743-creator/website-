"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Button } from "@/components/ui";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Aether workspace error:", error.digest || error.message);
  }, [error]);

  return (
    <div className="flex min-h-[60vh] items-center justify-center px-4">
      <div className="card-surface max-w-lg p-8">
        <h1 className="font-display text-2xl font-semibold text-ink">
          This view failed to load
        </h1>
        <p className="mt-2 text-sm text-ink-muted">
          A workspace page hit an error. Retry this view, or jump to another module.
        </p>
        {error.digest ? (
          <p className="mt-2 text-xs text-ink-faint">Ref: {error.digest}</p>
        ) : null}
        <div className="mt-5 flex flex-wrap gap-2">
          <Button type="button" onClick={reset}>
            Retry
          </Button>
          <Link
            href="/dashboard"
            className="inline-flex items-center rounded-xl border border-line bg-white px-3.5 py-2 text-sm font-medium"
          >
            Dashboard
          </Link>
          <Link
            href="/inbox"
            className="inline-flex items-center rounded-xl border border-line bg-white px-3.5 py-2 text-sm font-medium"
          >
            Inbox
          </Link>
        </div>
      </div>
    </div>
  );
}
