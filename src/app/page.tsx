import { NavShell } from "@/components/nav-shell";

export const dynamic = "force-dynamic";

export default function Home() {
  return (
    <NavShell>
      <section className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card/60 p-10 text-center">
        <h1 className="font-heading text-3xl tracking-tight sm:text-4xl">
          Movie Diary
        </h1>
        <p className="mt-2 max-w-md text-sm text-muted-foreground">
          A private cinema journal for the films we watch together.
        </p>
      </section>
    </NavShell>
  );
}
