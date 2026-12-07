"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";

import { ACCOUNT_NAME_REGEX } from "@/lib/account-name";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type LoginActionState = {
  error: string | null;
};

export type ForgotPasswordActionState = {
  error: string | null;
  sent: boolean;
};

const emailSchema = z.string().email("Please enter a valid username or email.");

const identifierSchema = z
  .string()
  .trim()
  .min(2, "Please enter a valid username or email.")
  .refine(
    (value) =>
      value.includes("@")
        ? emailSchema.safeParse(value).success
        : ACCOUNT_NAME_REGEX.test(value),
    { message: "Please enter a valid username or email." },
  )
  .transform((value) => value.toLowerCase());

const loginSchema = z.object({
  identifier: identifierSchema,
  password: z.string().min(1, "Please enter your password."),
});

async function resolveLoginEmail(
  identifier: string,
): Promise<{ email: string; error: null } | { email: null; error: string }> {
  if (identifier.includes("@")) {
    return { email: identifier, error: null };
  }

  const admin = createAdminClient();
  if (!admin) {
    return {
      email: null,
      error: "Username sign-in is not configured. Please sign in with email.",
    };
  }

  const { data, error } = await admin
    .from("allowed_users")
    .select("email, username")
    .not("username", "is", null);

  if (error || !data) {
    return {
      email: null,
      error: "Invalid username, email, or password.",
    };
  }

  const matched = data.find(
    (row) => row.username?.trim().toLowerCase() === identifier,
  );

  if (!matched?.email) {
    return {
      email: null,
      error: "Invalid username, email, or password.",
    };
  }

  return { email: matched.email.toLowerCase(), error: null };
}

/**
 * Signs in with Username or Email + Password and verifies the user is permitted
 * by the `allowed_users` RLS policy before allowing access to the diary.
 */
export async function signInAction(
  _prevState: LoginActionState,
  formData: FormData,
): Promise<LoginActionState> {
  const rawIdentifier = formData.get("email") ?? formData.get("identifier");
  const parsed = loginSchema.safeParse({
    identifier: rawIdentifier,
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ??
        "Please enter a valid username, email, and password.",
    };
  }

  const resolved = await resolveLoginEmail(parsed.data.identifier);
  if (resolved.error || !resolved.email) {
    return { error: resolved.error };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: resolved.email,
    password: parsed.data.password,
  });

  if (error || !data.user) {
    return { error: "Invalid username, email, or password." };
  }

  const { data: allowedUser, error: allowedError } = await supabase
    .from("allowed_users")
    .select("email")
    .limit(1)
    .maybeSingle();

  if (allowedError || !allowedUser) {
    await supabase.auth.signOut();
    return {
      error: "This account is not authorized to access Movie Diary.",
    };
  }

  redirect("/");
}

/**
 * Signs out the current user and returns them to `/login`.
 */
export async function signOutAction(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

function resolveRequestOrigin(headerList: Headers): string {
  const envUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (envUrl) {
    try {
      return new URL(envUrl).origin;
    } catch {
      // Ignore malformed env override and fall back to request headers.
    }
  }

  const origin = headerList.get("origin");
  if (origin) {
    try {
      const parsed = new URL(origin);
      if (parsed.protocol === "https:" || parsed.protocol === "http:") {
        return parsed.origin;
      }
    } catch {
      // Fall through to host header.
    }
  }

  const host = headerList.get("x-forwarded-host") ?? headerList.get("host");
  if (host) {
    const cleanHost = host.split(",")[0]?.trim();
    const protoHeader = headerList.get("x-forwarded-proto")?.split(",")[0]?.trim();
    const proto =
      protoHeader === "https" || protoHeader === "http"
        ? protoHeader
        : cleanHost?.startsWith("localhost") || cleanHost?.startsWith("127.0.0.1")
          ? "http"
          : "https";
    if (cleanHost) {
      return `${proto}://${cleanHost}`;
    }
  }

  return "http://localhost:3000";
}

/**
 * Sends a Supabase password reset email for an allowlisted Account Name or Email.
 * Always returns a generic `sent: true` state when an identifier does not match
 * so unauthenticated callers cannot enumerate allowlisted accounts.
 */
export async function requestPasswordResetAction(
  _prevState: ForgotPasswordActionState,
  formData: FormData,
): Promise<ForgotPasswordActionState> {
  const rawIdentifier = formData.get("identifier") ?? formData.get("email");
  const parsed = identifierSchema.safeParse(rawIdentifier);

  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ??
        "Please enter a valid username or email.",
      sent: false,
    };
  }

  const identifier = parsed.data;
  const admin = createAdminClient();
  let targetEmail: string | null = null;

  if (identifier.includes("@")) {
    if (admin) {
      const { data } = await admin
        .from("allowed_users")
        .select("email")
        .ilike("email", identifier)
        .maybeSingle();
      targetEmail = data?.email?.toLowerCase() ?? null;
    } else {
      targetEmail = identifier;
    }
  } else {
    if (!admin) {
      return {
        error:
          "Account name lookup is not configured. Please enter your email address.",
        sent: false,
      };
    }

    const resolved = await resolveLoginEmail(identifier);
    targetEmail = resolved.email;
  }

  if (!targetEmail) {
    return { error: null, sent: true };
  }

  const headerList = await headers();
  const origin = resolveRequestOrigin(headerList);
  const redirectTo = `${origin}/auth/callback?next=/reset-password`;

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(targetEmail, {
    redirectTo,
  });

  if (error) {
    return {
      error: "Could not send password reset email right now. Please try again.",
      sent: false,
    };
  }

  return { error: null, sent: true };
}
