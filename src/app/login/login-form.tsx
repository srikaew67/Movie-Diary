"use client";

import { useActionState } from "react";
import Link from "next/link";

import { signInAction, type LoginActionState } from "@/app/login/actions";
import { useI18n } from "@/components/i18n-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const INITIAL_STATE: LoginActionState = { error: null };

/**
 * Client form for Username or Email + Password authentication.
 */
export function LoginForm() {
  const { dict } = useI18n();
  const [state, formAction, isPending] = useActionState(
    signInAction,
    INITIAL_STATE,
  );

  return (
    <form action={formAction} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="email">{dict.login.identifierLabel}</Label>
        <Input
          id="email"
          name="email"
          type="text"
          autoComplete="username"
          required
          placeholder={dict.login.identifierPlaceholder}
          className="h-10 bg-background/60"
        />
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <Label htmlFor="password">{dict.login.passwordLabel}</Label>
          <Link
            href="/forgot-password"
            className="text-xs font-medium text-primary underline-offset-4 hover:underline"
          >
            {dict.login.forgotPasswordLink}
          </Link>
        </div>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          placeholder="••••••••"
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

      <Button
        type="submit"
        disabled={isPending}
        className="h-10 w-full font-medium"
      >
        {isPending ? dict.login.signingIn : dict.login.signIn}
      </Button>
    </form>
  );
}
