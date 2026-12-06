"use client";

import * as React from "react";
import { useActionState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2 } from "lucide-react";

import {
  requestPasswordResetAction,
  type ForgotPasswordActionState,
} from "@/app/login/actions";
import { useI18n } from "@/components/i18n-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const INITIAL_STATE: ForgotPasswordActionState = { error: null, sent: false };

export interface ForgotPasswordFormProps {
  expiredLink?: boolean;
}

export function ForgotPasswordForm({
  expiredLink = false,
}: ForgotPasswordFormProps) {
  const { dict } = useI18n();
  const [state, formAction, isPending] = useActionState(
    requestPasswordResetAction,
    INITIAL_STATE,
  );

  return (
    <div className="space-y-4">
      {expiredLink && !state.sent ? (
        <p
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          {dict.forgotPassword.expiredLinkError}
        </p>
      ) : null}

      <form action={formAction} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="identifier">
            {dict.forgotPassword.identifierLabel}
          </Label>
          <Input
            id="identifier"
            name="identifier"
            type="text"
            autoComplete="username"
            required
            placeholder={dict.forgotPassword.identifierPlaceholder}
            className="h-10 bg-background/60"
          />
        </div>

        {state.error ? (
          <p
            role="alert"
            className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
          >
            {state.error}
          </p>
        ) : null}

        {state.sent ? (
          <p
            role="status"
            className="flex items-start gap-2 rounded-lg border border-primary/25 bg-primary/10 px-3 py-2.5 text-sm text-primary"
          >
            <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>{dict.forgotPassword.sentMessage}</span>
          </p>
        ) : null}

        <Button
          type="submit"
          disabled={isPending}
          className="h-10 w-full font-medium"
        >
          {isPending
            ? dict.forgotPassword.sending
            : dict.forgotPassword.sendResetLink}
        </Button>
      </form>

      <div className="text-center">
        <Link
          href="/login"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          <span>{dict.forgotPassword.backToLogin}</span>
        </Link>
      </div>
    </div>
  );
}
