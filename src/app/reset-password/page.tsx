import { redirect } from "next/navigation";
import { KeyRound } from "lucide-react";

import { ResetPasswordForm } from "@/app/reset-password/reset-password-form";
import { LanguageToggle } from "@/components/language-toggle";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getDictionary } from "@/lib/i18n";
import { getServerLocale } from "@/lib/i18n-server";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function ResetPasswordPage() {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    redirect("/forgot-password?error=expired");
  }

  const locale = await getServerLocale();
  const dict = getDictionary(locale);

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="flex flex-1 flex-col items-center justify-center gap-4 px-4 py-12 outline-none"
    >
      <div className="w-full max-w-sm space-y-3">
        <div className="flex justify-end">
          <LanguageToggle />
        </div>
        <Card className="border border-border/90 bg-card shadow-sm ring-0">
          <CardHeader className="space-y-3 border-b border-dashed border-border pb-5 text-center">
            <div className="mx-auto flex size-11 items-center justify-center rounded-full border border-border bg-secondary text-primary">
              <KeyRound className="size-5" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <CardTitle className="font-heading text-2xl tracking-tight">
                {dict.resetPassword.title}
              </CardTitle>
            </div>
          </CardHeader>
          <CardContent className="pt-5">
            <ResetPasswordForm userEmail={user.email ?? null} />
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
