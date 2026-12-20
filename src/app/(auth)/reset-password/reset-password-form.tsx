"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2 } from "lucide-react";

import { resetPasswordAction } from "@/app/(auth)/reset-password/actions";
import { Button } from "@/components/ui/button";
import { PasswordInput } from "@/components/password-input";
import { Label } from "@/components/ui/label";
import { COPY } from "@/lib/copy";
import {
  getLocalizedPasswordIssueMessage,
  PASSWORD_MIN_LENGTH,
  validatePasswordPair,
} from "@/lib/password";

export interface ResetPasswordFormProps {
  userEmail: string | null;
}

export function ResetPasswordForm({ userEmail }: ResetPasswordFormProps) {
  const router = useRouter();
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

    const issue = validatePasswordPair(newPassword, confirmPassword);
    if (issue) {
      reportIssue(
        issue === "mismatch" ? "reset-confirm-password" : "reset-new-password",
        getLocalizedPasswordIssueMessage(issue, COPY.settings),
      );
      return;
    }

    setIsPending(true);
    try {
      const result = await resetPasswordAction({
        newPassword,
        confirmPassword,
      });

      if (result.error || !result.success) {
        setError(result.error ?? COPY.settings.passwordTooShort);
        return;
      }

      setSuccessMessage(COPY.resetPassword.successMessage);
      router.push("/");
      router.refresh();
    } catch {
      setError("Could not update password right now. Please try again.");
    } finally {
      setIsPending(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      {userEmail ? (
        <p className="text-center text-xs text-muted-foreground">
          {COPY.resetPassword.subtitle(userEmail)}
        </p>
      ) : null}

      <div className="space-y-2">
        <Label htmlFor="reset-new-password">
          {COPY.resetPassword.newPasswordLabel}
        </Label>
        <PasswordInput
          id="reset-new-password"
          error={invalidField === "reset-new-password" ? error : null}
          name="new_password"
          autoComplete="new-password"
          minLength={PASSWORD_MIN_LENGTH}
          value={newPassword}
          onChange={(event) => {
            setNewPassword(event.target.value);
            if (error) setError(null);
          }}
          className="h-11 sm:h-10 bg-background/60"
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="reset-confirm-password">
          {COPY.resetPassword.confirmPasswordLabel}
        </Label>
        <PasswordInput
          id="reset-confirm-password"
          error={invalidField === "reset-confirm-password" ? error : null}
          name="confirm_password"
          autoComplete="new-password"
          minLength={PASSWORD_MIN_LENGTH}
          value={confirmPassword}
          onChange={(event) => {
            setConfirmPassword(event.target.value);
            if (error) setError(null);
          }}
          className="h-11 sm:h-10 bg-background/60"
        />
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
          <Check className="size-4 shrink-0" aria-hidden="true" />
          <span>{successMessage}</span>
        </p>
      ) : null}

      <Button
        type="submit"
        disabled={isPending}
        className="h-11 sm:h-10 w-full font-medium"
      >
        {isPending ? (
          <>
            <Loader2 className="mr-2 size-4 animate-spin" aria-hidden="true" />
            <span>{COPY.resetPassword.saving}</span>
          </>
        ) : (
          <span>{COPY.resetPassword.saveNewPassword}</span>
        )}
      </Button>
    </form>
  );
}
