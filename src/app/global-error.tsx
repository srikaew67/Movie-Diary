"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, RotateCcw } from "lucide-react";

import "./globals.css";

interface GlobalErrorProps {
  error: unknown;
  reset: () => void;
}

/**
 * Root-level error boundary used when an error escapes the root layout.
 */
export default function GlobalError({ error, reset }: GlobalErrorProps) {
  const digest =
    typeof error === "object" &&
    error !== null &&
    "digest" in error &&
    typeof (error as { digest?: unknown }).digest === "string"
      ? (error as { digest: string }).digest
      : null;

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="en" className="h-full antialiased">
      <body className="flex min-h-dvh flex-col bg-background text-foreground">
        <title>Something went wrong | Movie Diary</title>
        <main
          id="main-content"
          tabIndex={-1}
          className="flex flex-1 flex-col items-center justify-center px-4 py-12 outline-none"
        >
          <div className="w-full max-w-md rounded-xl border border-border/90 bg-card p-6 text-center text-card-foreground shadow-sm">
            <div className="mx-auto mb-4 flex size-11 items-center justify-center rounded-full border border-border bg-secondary text-primary">
              <AlertTriangle className="size-5" aria-hidden="true" />
            </div>
            <h1 className="font-heading text-2xl font-semibold tracking-tight">
              Something went wrong
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              The application encountered an unexpected error. Try reloading the
              view or returning to the home page.
            </p>
            {digest ? (
              <p className="mt-3 font-mono text-xs text-muted-foreground">
                Reference: {digest}
              </p>
            ) : null}
            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => reset()}
                className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/80"
              >
                <RotateCcw className="size-4" aria-hidden="true" />
                Try again
              </button>
              <Link
                href="/"
                className="inline-flex h-8 items-center justify-center rounded-lg border border-border bg-background px-3 text-sm font-medium text-foreground transition-colors hover:bg-muted"
              >
                Return to diary
              </Link>
            </div>
          </div>
        </main>
      </body>
    </html>
  );
}
