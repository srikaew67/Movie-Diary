"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2 } from "lucide-react";

import { resetPasswordAction } from "@/app/reset-password/actions";
import { useI18n } from "@/components/i18n-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
  const { dict } = useI18n();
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

    const issue = validatePasswordPair(newPassword, confirmPassword);
    if (issue) {
      setError(getLocalizedPasswordIssueMessage(issue, dict.settings));
      return;
    }

    setIsPending(true);
    try {
      const result = await resetPasswordAction({
        newPassword,
        confirmPassword,
      });

      if (result.error || !result.success) {
        setError(result.error ?? dict.settings.passwordTooShort);
        return;
      }

      setSuccessMessage(dict.resetPassword.successMessage);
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
          {dict.resetPassword.subtitle(userEmail)}
        </p>
      ) : null}

      <div className="space-y-2">
        <Label htmlFor="reset-new-password">
          {dict.resetPassword.newPasswordLabel}
        </Label>
        <Input
          id="reset-new-password"
          name="new_password"
          type="password"
          autoComplete="new-password"
          minLength={PASSWORD_MIN_LENGTH}
          value={newPassword}
          onChange={(event) => {
            setNewPassword(event.target.value);
            if (error) setError(null);
          }}
          className="h-10 bg-background/60"
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="reset-confirm-password">
          {dict.resetPassword.confirmPasswordLabel}
        </Label>
        <Input
          id="reset-confirm-password"
          name="confirm_password"
          type="password"
          autoComplete="new-password"
          minLength={PASSWORD_MIN_LENGTH}
          value={confirmPassword}
          onChange={(event) => {
            setConfirmPassword(event.target.value);
            if (error) setError(null);
          }}
          className="h-10 bg-background/60"
        />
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
          <Check className="size-4 shrink-0" aria-hidden="true" />
          <span>{successMessage}</span>
        </p>
      ) : null}

      <Button
        type="submit"
        disabled={isPending}
        className="h-10 w-full font-medium"
      >
        {isPending ? (
          <>
            <Loader2 className="mr-2 size-4 animate-spin" aria-hidden="true" />
            <span>{dict.resetPassword.saving}</span>
          </>
        ) : (
          <span>{dict.resetPassword.saveNewPassword}</span>
        )}
      </Button>
    </form>
  );
}
