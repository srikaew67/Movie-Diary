import { Film } from "lucide-react";

import { LoginForm } from "@/app/login/login-form";
import { LanguageToggle } from "@/components/language-toggle";
import { getDictionary } from "@/lib/i18n";
import { getServerLocale } from "@/lib/i18n-server";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default async function LoginPage() {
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
              <Film className="size-5" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <CardTitle className="font-heading text-2xl tracking-tight">
                {dict.login.title}
              </CardTitle>
              <CardDescription>{dict.login.subtitle}</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="pt-5">
            <LoginForm />
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
