import { notFound, redirect } from "next/navigation";

import { EditEntryForm } from "@/app/entries/[id]/edit/edit-entry-form";
import { NavShell } from "@/components/nav-shell";
import { getEntryById } from "@/lib/entries";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

interface EditEntryPageProps {
  params: Promise<{ id: string }>;
}

export default async function EditEntryPage({ params }: EditEntryPageProps) {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/login");
  }

  const { id } = await params;
  const entry = await getEntryById(id, supabase);

  if (!entry) {
    notFound();
  }

  return (
    <NavShell>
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
