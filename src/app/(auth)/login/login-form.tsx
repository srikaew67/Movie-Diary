"use client";

import { Eye, EyeOff } from "lucide-react";
import { useActionState, useState } from "react";
import Link from "next/link";

import {
  signInAction,
  type LoginActionState,
} from "@/app/(auth)/login/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { COPY } from "@/lib/copy";

const INITIAL_STATE: LoginActionState = { error: null };

/**
 * Client form for Username or Email + Password authentication.
 */
export function LoginForm() {
  const [showPassword, setShowPassword] = useState(false);
  const VisibilityIcon = showPassword ? EyeOff : Eye;
  const [state, formAction, isPending] = useActionState(
    signInAction,
    INITIAL_STATE,
  );

  return (
    <form
      action={formAction}
      onSubmit={() => setShowPassword(false)}
      className="space-y-4"
    >
      <div className="space-y-2">
        <Label htmlFor="email">{COPY.login.identifierLabel}</Label>
        <Input
          id="email"
          name="email"
          type="text"
          autoComplete="username"
          required
          placeholder={COPY.login.identifierPlaceholder}
          className="h-10 bg-background/60"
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
        <div className="relative">
          <Input
            id="password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            required
            placeholder="••••••••"
            className="h-10 bg-background/60 pr-12"
          />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="absolute inset-y-0 right-0 h-full w-11 text-muted-foreground hover:bg-transparent hover:text-muted-foreground dark:hover:bg-transparent"
            aria-controls="password"
            onClick={() => setShowPassword((visible) => !visible)}
          >
            <VisibilityIcon aria-hidden="true" />
            <span className="sr-only">
              {showPassword ? COPY.login.hidePassword : COPY.login.showPassword}
            </span>
          </Button>
        </div>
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
        {isPending ? COPY.login.signingIn : COPY.login.signIn}
      </Button>
    </form>
  );
}
