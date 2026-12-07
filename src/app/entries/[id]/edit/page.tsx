import { notFound, redirect } from "next/navigation";

import { EditEntryForm } from "@/app/entries/[id]/edit/edit-entry-form";
import { NavShell } from "@/components/nav-shell";
import { getEntryById } from "@/lib/entries";
import { getNavShellUser } from "@/lib/nav-user";
import { getCurrentUser } from "@/lib/supabase/request-context";

export const dynamic = "force-dynamic";

interface EditEntryPageProps {
  params: Promise<{ id: string }>;
}

export default async function EditEntryPage({ params }: EditEntryPageProps) {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  const { id } = await params;
  const [entry, navUser] = await Promise.all([
    getEntryById(id),
    getNavShellUser(),
  ]);

  if (!entry) {
    notFound();
  }

  return (
    <NavShell initialUser={navUser}>
      <EditEntryForm
        entryId={entry.id}
        movieTitle={entry.movie.title}
        movieYear={entry.movie.year}
        initialWatchedOn={entry.watched_on}
        initialWatchedWhere={entry.watched_where}
        initialOccasion={entry.occasion}
        initialSharedNote={entry.shared_note}
        initialBlindRating={entry.blind_rating}
        initialPhotos={entry.photos ?? []}
      />
    </NavShell>
  );
}
