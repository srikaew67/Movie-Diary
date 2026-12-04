"use server";

import { redirect } from "next/navigation";
import { z } from "zod";

import { createClient } from "@/lib/supabase/server";

export type LoginActionState = {
  error: string | null;
};

const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .email("Please enter a valid email address.")
    .transform((value) => value.toLowerCase()),
  password: z.string().min(1, "Please enter your password."),
});

/**
 * Signs in with Email + Password and verifies the user is permitted by the
 * `allowed_users` RLS policy before allowing access to the diary.
 */
export async function signInAction(
  _prevState: LoginActionState,
  formData: FormData,
): Promise<LoginActionState> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ??
        "Please enter a valid email and password.",
    };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error || !data.user) {
    return { error: "Invalid email or password." };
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
