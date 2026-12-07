"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, RotateCcw } from "lucide-react";

import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

interface ErrorBoundaryProps {
  error: unknown;
  reset: () => void;
}

function getErrorDigest(error: unknown): string | null {
  if (
    typeof error === "object" &&
    error !== null &&
    "digest" in error &&
    typeof (error as { digest?: unknown }).digest === "string"
  ) {
    return (error as { digest: string }).digest;
  }
  return null;
}

/**
 * Route-segment error boundary rendered inside the root layout.
 */
export default function ErrorBoundary({ error, reset }: ErrorBoundaryProps) {
  const digest = getErrorDigest(error);

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="flex flex-1 flex-col items-center justify-center px-4 py-12 outline-none"
    >
      <div className="w-full max-w-md">
        <Card className="border border-border/90 bg-card shadow-sm ring-0">
          <CardHeader className="space-y-3 border-b border-dashed border-border pb-5 text-center">
            <div className="mx-auto flex size-11 items-center justify-center rounded-full border border-border bg-secondary text-primary">
              <AlertTriangle className="size-5" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <CardTitle className="font-heading text-2xl tracking-tight">
                Something went wrong
              </CardTitle>
              <CardDescription>
                An unexpected error interrupted this page. You can try loading
                it again or return to the diary.
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-4 pt-5 text-center">
            {digest ? (
              <p className="font-mono text-xs text-muted-foreground">
                Reference: {digest}
              </p>
            ) : null}
            <div className="flex flex-wrap items-center justify-center gap-3">
              <Button type="button" onClick={() => reset()}>
                <RotateCcw className="size-4" aria-hidden="true" />
                Try again
              </Button>
              <Link href="/" className={buttonVariants({ variant: "outline" })}>
                Return to diary
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
