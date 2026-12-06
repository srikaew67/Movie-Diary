"use client";

import * as React from "react";
import { Check, KeyRound, Loader2 } from "lucide-react";

import { changePasswordAction } from "@/app/settings/actions";
import { useI18n } from "@/components/i18n-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  getLocalizedPasswordIssueMessage,
  PASSWORD_MIN_LENGTH,
  validatePasswordPair,
} from "@/lib/password";

export function ChangePasswordForm() {
  const { dict } = useI18n();
  const [currentPassword, setCurrentPassword] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [successMessage, setSuccessMessage] = React.useState<string | null>(
    null,
  );
  const [isPending, setIsPending] = React.useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccessMessage(null);

    if (!currentPassword) {
      setError(dict.settings.incorrectCurrentPassword);
      return;
    }

    const issue = validatePasswordPair(
      newPassword,
      confirmPassword,
      currentPassword,
    );
    if (issue) {
      setError(getLocalizedPasswordIssueMessage(issue, dict.settings));
      return;
    }

    setIsPending(true);
    try {
      const result = await changePasswordAction({
        currentPassword,
        newPassword,
        confirmPassword,
      });

      if (result.error || !result.success) {
        if (result.error === "Current password is incorrect.") {
          setError(dict.settings.incorrectCurrentPassword);
        } else {
          setError(result.error ?? dict.settings.passwordTooShort);
        }
        return;
      }

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setSuccessMessage(dict.settings.passwordUpdated);
    } catch {
      setError("Could not update password right now. Please try again.");
    } finally {
      setIsPending(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3" noValidate>
      <div className="space-y-1">
        <h3 className="flex items-center gap-2 text-sm font-medium text-foreground">
          <KeyRound className="size-4 text-primary" aria-hidden="true" />
          <span>{dict.settings.changePasswordTitle}</span>
        </h3>
        <p className="text-xs text-muted-foreground">
          {dict.settings.changePasswordDesc}
        </p>
      </div>

      <div className="grid gap-3 sm:max-w-md">
        <div className="space-y-1.5">
          <Label htmlFor="current-password">
            {dict.settings.currentPasswordLabel}
          </Label>
          <Input
            id="current-password"
            name="current_password"
            type="password"
            autoComplete="current-password"
            value={currentPassword}
            onChange={(event) => {
              setCurrentPassword(event.target.value);
              if (error) setError(null);
              if (successMessage) setSuccessMessage(null);
            }}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="new-password">{dict.settings.newPasswordLabel}</Label>
          <Input
            id="new-password"
            name="new_password"
            type="password"
            autoComplete="new-password"
            minLength={PASSWORD_MIN_LENGTH}
            value={newPassword}
            onChange={(event) => {
              setNewPassword(event.target.value);
              if (error) setError(null);
              if (successMessage) setSuccessMessage(null);
            }}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="confirm-new-password">
            {dict.settings.confirmPasswordLabel}
          </Label>
          <Input
            id="confirm-new-password"
            name="confirm_new_password"
            type="password"
            autoComplete="new-password"
            minLength={PASSWORD_MIN_LENGTH}
            value={confirmPassword}
            onChange={(event) => {
              setConfirmPassword(event.target.value);
              if (error) setError(null);
              if (successMessage) setSuccessMessage(null);
            }}
          />
        </div>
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

      <div>
        <Button type="submit" variant="secondary" disabled={isPending}>
          {isPending ? (
            <>
              <Loader2 className="mr-2 size-4 animate-spin" aria-hidden="true" />
              <span>{dict.settings.updatingPassword}</span>
            </>
          ) : (
            <span>{dict.settings.updatePasswordBtn}</span>
          )}
        </Button>
      </div>
    </form>
  );
}
