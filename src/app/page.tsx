import { Suspense } from "react";
import Link from "next/link";
import { PlusCircle } from "lucide-react";

import { NavShell } from "@/components/nav-shell";
import { TimelineList } from "@/components/timeline-list";
import { Button } from "@/components/ui/button";
import { getTimelineEntries } from "@/lib/entries";

export const dynamic = "force-dynamic";

interface HomePageProps {
  searchParams: Promise<{
    page?: string;
    view?: string;
  }>;
}

export default async function Home({ searchParams }: HomePageProps) {
  const resolvedSearchParams = await searchParams;
  const parsedPage = Number.parseInt(resolvedSearchParams.page ?? "1", 10);
  const page = Number.isFinite(parsedPage) && parsedPage >= 1 ? parsedPage : 1;
  const view = resolvedSearchParams.view === "list" ? "list" : "grid";

  const timeline = await getTimelineEntries({ page, pageSize: 20 });

  return (
    <NavShell>
      <div className="space-y-6">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1">
            <h1 className="font-heading text-3xl font-semibold tracking-tight sm:text-4xl">
              Movie Diary
            </h1>
            <p className="text-sm text-muted-foreground">
              A private cinema journal for the films we watch together.
            </p>
          </div>

          <Button asChild className="gap-2">
            <Link href="/entries/new">
              <PlusCircle className="size-4" aria-hidden="true" />
              <span>+ Log a movie</span>
            </Link>
          </Button>
        </header>

        <Suspense fallback={null}>
          <TimelineList
            entries={timeline.entries}
            page={timeline.page}
            totalPages={timeline.totalPages}
            totalCount={timeline.totalCount}
            view={view}
          />
        </Suspense>
      </div>
    </NavShell>
  );
}
