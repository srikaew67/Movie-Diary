"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, Save } from "lucide-react";

import { updateAccountNameAction } from "@/app/settings/actions";
import { useI18n } from "@/components/i18n-provider";
import { PROFILE_UPDATED_EVENT } from "@/components/profile-menu-toggle";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { isValidAccountName, normalizeAccountName } from "@/lib/account-name";

export interface AccountNameFormProps {
  initialUsername: string | null;
  userEmail: string | null;
}

export function AccountNameForm({
  initialUsername,
  userEmail,
}: AccountNameFormProps) {
  const router = useRouter();
  const { dict } = useI18n();
  const [savedUsername, setSavedUsername] = React.useState(
    initialUsername ?? "",
  );
  const [username, setUsername] = React.useState(initialUsername ?? "");
  const [error, setError] = React.useState<string | null>(null);
  const [successMessage, setSuccessMessage] = React.useState<string | null>(
    null,
  );
  const [isPending, setIsPending] = React.useState(false);

  const normalizedInput = normalizeAccountName(username);
  const hasChanges = normalizedInput !== savedUsername;

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!hasChanges || isPending) {
      return;
    }

    setError(null);
    setSuccessMessage(null);

    if (!isValidAccountName(normalizedInput)) {
      setError(dict.settings.accountNameInvalid);
      return;
    }

    setIsPending(true);
    try {
      const result = await updateAccountNameAction({
        username: normalizedInput,
      });
      if (result.error || !result.success) {
        if (result.error === "This account name is already taken.") {
          setError(dict.settings.accountNameTaken);
        } else {
          setError(result.error ?? dict.settings.accountNameInvalid);
        }
        return;
      }

      const nextSavedUsername = result.username ?? normalizedInput;
      setUsername(nextSavedUsername);
      setSavedUsername(nextSavedUsername);
      setSuccessMessage(dict.settings.accountNameSaved);
      window.dispatchEvent(new Event(PROFILE_UPDATED_EVENT));
      router.refresh();
    } catch {
      setError("Could not update account name right now. Please try again.");
    } finally {
      setIsPending(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="space-y-1 text-sm">
        <p className="text-xs font-medium text-muted-foreground">
          {dict.settings.emailLabel}
        </p>
        <p className="font-medium text-foreground">
          {userEmail ?? "Authenticated member"}
        </p>
        <p className="text-xs text-muted-foreground">
          {dict.settings.allowlistedSession}
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3" noValidate>
        <div className="space-y-2">
          <Label htmlFor="account-name">{dict.settings.accountNameLabel}</Label>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <Input
              id="account-name"
              name="account_name"
              value={username}
              onChange={(event) => {
                setUsername(event.target.value);
                if (error) setError(null);
                if (successMessage) setSuccessMessage(null);
              }}
              placeholder={dict.settings.accountNamePlaceholder}
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              maxLength={40}
              className="sm:max-w-xs"
            />
            <Button
              type="submit"
              variant="secondary"
              disabled={!hasChanges || isPending}
              className="gap-2 sm:shrink-0"
            >
              {isPending ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  <span>{dict.settings.saving}</span>
                </>
              ) : (
                <>
                  <Save className="size-4" aria-hidden="true" />
                  <span>{dict.settings.saveAccountName}</span>
                </>
              )}
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            {dict.settings.accountNameDesc}
          </p>
        </div>

        {error ? (
          <p
            role="alert"
            className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
          >
            {error}
          </p>
        ) : null}

        {successMessage ? (
          <p
            role="status"
            className="flex items-center gap-2 rounded-lg border border-primary/25 bg-primary/10 px-3 py-2 text-sm text-primary"
          >
            <Check className="size-4" aria-hidden="true" />
            <span>{successMessage}</span>
          </p>
        ) : null}
      </form>
    </div>
  );
}
