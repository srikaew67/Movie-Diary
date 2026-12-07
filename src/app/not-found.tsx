import Link from "next/link";
import { Film } from "lucide-react";

import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

/**
 * Global 404 page rendered for unmatched routes or explicit `notFound()` calls.
 */
export default function NotFound() {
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
              <Film className="size-5" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <p className="text-xs font-medium tracking-widest text-muted-foreground uppercase">
                404
              </p>
              <CardTitle className="font-heading text-2xl tracking-tight">
                Page not found
              </CardTitle>
              <CardDescription>
                That screening isn&apos;t in the diary. Check the link or head
                back to your timeline.
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center justify-center gap-3 pt-5">
            <Link href="/" className={buttonVariants()}>
              Back to diary
            </Link>
            <Link
              href="/explore"
              className={buttonVariants({ variant: "outline" })}
            >
              Explore films
            </Link>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
