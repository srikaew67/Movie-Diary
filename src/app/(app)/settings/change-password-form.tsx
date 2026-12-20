"use client";

import * as React from "react";
import { Check, KeyRound, Loader2 } from "lucide-react";

import { changePasswordAction } from "@/app/(app)/settings/actions";
import { Button } from "@/components/ui/button";
import { PasswordInput } from "@/components/password-input";
import { Label } from "@/components/ui/label";
import { COPY } from "@/lib/copy";
import {
  getLocalizedPasswordIssueMessage,
  PASSWORD_MIN_LENGTH,
  validatePasswordPair,
} from "@/lib/password";

export function ChangePasswordForm() {
  const [currentPassword, setCurrentPassword] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [invalidField, setInvalidField] = React.useState("");
  function reportIssue(id: string, message: string) {
    setInvalidField(id);
    setError(message);
    document.getElementById(id)?.focus();
  }

  const [error, setError] = React.useState<string | null>(null);
  const [successMessage, setSuccessMessage] = React.useState<string | null>(
    null,
  );
  const [isPending, setIsPending] = React.useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setInvalidField("");
    setError(null);
    setSuccessMessage(null);

    if (!currentPassword) {
      reportIssue("current-password", COPY.settings.incorrectCurrentPassword);
      return;
    }

    const issue = validatePasswordPair(
      newPassword,
      confirmPassword,
      currentPassword,
    );
    if (issue) {
      reportIssue(
        issue === "mismatch" ? "confirm-new-password" : "new-password",
        getLocalizedPasswordIssueMessage(issue, COPY.settings),
      );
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
          reportIssue("current-password", COPY.settings.incorrectCurrentPassword);
        } else {
          setError(result.error ?? COPY.settings.passwordTooShort);
        }
        return;
      }

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setSuccessMessage(COPY.settings.passwordUpdated);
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
          <span>{COPY.settings.changePasswordTitle}</span>
        </h3>
        <p className="text-xs text-muted-foreground">
          {COPY.settings.changePasswordDesc}
        </p>
      </div>

      <div className="grid gap-3 sm:max-w-md">
        <div className="space-y-1.5">
          <Label htmlFor="current-password">
            {COPY.settings.currentPasswordLabel}
          </Label>
          <PasswordInput
            id="current-password"
            error={invalidField === "current-password" ? error : null}
            name="current_password"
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
          <Label htmlFor="new-password">{COPY.settings.newPasswordLabel}</Label>
          <PasswordInput
            id="new-password"
            error={invalidField === "new-password" ? error : null}
            name="new_password"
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
            {COPY.settings.confirmPasswordLabel}
          </Label>
          <PasswordInput
            id="confirm-new-password"
            error={invalidField === "confirm-new-password" ? error : null}
            name="confirm_new_password"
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

      {error && !invalidField ? (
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
              <span>{COPY.settings.updatingPassword}</span>
            </>
          ) : (
            <span>{COPY.settings.updatePasswordBtn}</span>
          )}
        </Button>
      </div>
    </form>
  );
}
