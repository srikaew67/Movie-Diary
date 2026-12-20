"use client";

import { useActionState } from "react";
import Link from "next/link";

import { signInAction, type LoginActionState } from "@/app/(auth)/login/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { COPY } from "@/lib/copy";

const INITIAL_STATE: LoginActionState = { error: null };

/**
 * Client form for Username or Email + Password authentication.
 */
export function LoginForm() {
  const [state, formAction, isPending] = useActionState(
    signInAction,
    INITIAL_STATE,
  );

  return (
    <form action={formAction} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="email">{COPY.login.identifierLabel}</Label>
        <Input
          id="email"
          name="email"
          type="text"
          autoComplete="username"
          required
          placeholder={COPY.login.identifierPlaceholder}
          className="h-11 sm:h-10 bg-background/60"
        />
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <Label htmlFor="password">{COPY.login.passwordLabel}</Label>
          <Link
            href="/forgot-password"
            className="text-xs font-medium text-primary underline-offset-4 hover:underline"
          >
            {COPY.login.forgotPasswordLink}
          </Link>
        </div>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          placeholder="••••••••"
          className="h-11 sm:h-10 bg-background/60"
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
        className="h-11 sm:h-10 w-full font-medium"
      >
        {isPending ? COPY.login.signingIn : COPY.login.signIn}
      </Button>
    </form>
  );
}
