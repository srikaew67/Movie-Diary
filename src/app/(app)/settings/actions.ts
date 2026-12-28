"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { z } from "zod";

import { ACCOUNT_NAME_REGEX } from "@/lib/account-name";
import {
  getPasswordValidationErrorMessage,
  validatePasswordPair,
} from "@/lib/password";
import { removeDiaryMediaObjects } from "@/lib/storage";
import { isSafeDiaryStoragePath } from "@/lib/storage-shared";
import { createClient } from "@/lib/supabase/server";

export interface UpdateProfileActionInput {
  display_name: string;
  accent_color: string;
  avatar_url?: string | null;
}

export type SettingsActionResult = {
  error: string | null;
  success?: boolean;
};

const profileUpdateSchema = z.object({
  display_name: z
    .string()
    .trim()
    .min(1, "Display name must be between 1 and 60 characters.")
    .max(60, "Display name must be between 1 and 60 characters."),
  accent_color: z
    .string()
    .trim()
    .regex(
      /^#[0-9a-fA-F]{6}$/,
      "Accent color must be a valid #RRGGBB hex color.",
    ),
  avatar_url: z
    .string()
    .trim()
    .refine(isSafeDiaryStoragePath, {
      message: "Invalid avatar storage path.",
    })
    .nullable()
    .optional(),
});

/**
 * Updates the current authenticated user's profile (`display_name`, `accent_color`,
 * and optional `avatar_url`) scoped to `id = user.id` to satisfy `profiles_update`
 * RLS, cleaning up replaced avatar files and revalidating profile-displaying routes.
 */
export async function updateProfileAction(
  input: UpdateProfileActionInput,
): Promise<SettingsActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { error: "You must be signed in to update your profile." };
  }

  const parsed = profileUpdateSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ?? "Invalid profile details provided.",
    };
  }

  const includesAvatar = parsed.data.avatar_url !== undefined;
  let previousAvatarPath: string | null = null;

  if (includesAvatar) {
    const { data: existingProfile } = await supabase
      .from("profiles")
      .select("avatar_url")
      .eq("id", user.id)
      .maybeSingle();

    previousAvatarPath = existingProfile?.avatar_url ?? null;
  }

  const updatePayload: {
    display_name: string;
    accent_color: string;
    avatar_url?: string | null;
  } = {
    display_name: parsed.data.display_name,
    accent_color: parsed.data.accent_color,
  };

  if (includesAvatar) {
    updatePayload.avatar_url = parsed.data.avatar_url ?? null;
  }

  const { error: updateError } = await supabase
    .from("profiles")
    .update(updatePayload)
    .eq("id", user.id);

  if (updateError) {
    return { error: `Failed to update profile: ${updateError.message}` };
  }

  if (
    includesAvatar &&
    previousAvatarPath &&
    previousAvatarPath !== (parsed.data.avatar_url ?? null) &&
    isSafeDiaryStoragePath(previousAvatarPath)
  ) {
    await removeDiaryMediaObjects([previousAvatarPath], supabase);
  }

  revalidateTag("diary-profiles", "max");
  revalidatePath("/settings");
  revalidatePath("/");
  revalidatePath("/stats");
  revalidatePath("/watchlist");
  revalidatePath("/entries", "layout");

  return { error: null, success: true };
}

export type AccountNameActionResult = {
  error: string | null;
  success: boolean;
  username?: string;
};

const accountNameSchema = z.object({
  username: z
    .string()
    .trim()
    .regex(
      ACCOUNT_NAME_REGEX,
      "Account name must be 2–40 characters using only letters, numbers, ., _, or -.",
    ),
});

export async function updateAccountNameAction(input: {
  username: string;
}): Promise<AccountNameActionResult> {
  const parsed = accountNameSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ??
        "Account name must be 2–40 characters using only letters, numbers, ., _, or -.",
      success: false,
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user || !user.email) {
    return { error: "You must be signed in.", success: false };
  }

  const normalizedUsername = parsed.data.username;

  const { data, error: updateError } = await supabase
    .from("allowed_users")
    .update({ username: normalizedUsername })
    .ilike("email", user.email)
    .select("username")
    .maybeSingle();

  if (updateError) {
    if (updateError.code === "23505") {
      return {
        error: "This account name is already taken.",
        success: false,
      };
    }

    return {
      error: updateError.message || "Could not update account name.",
      success: false,
    };
  }

  if (!data) {
    return {
      error: "Your account is not allowlisted.",
      success: false,
    };
  }

  revalidatePath("/settings");
  revalidatePath("/");
  revalidatePath("/stats");
  revalidatePath("/watchlist");
  revalidatePath("/entries", "layout");

  return {
    error: null,
    success: true,
    username: data.username ?? normalizedUsername,
  };
}

export interface ChangePasswordActionInput {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

export async function changePasswordAction(
  input: ChangePasswordActionInput,
): Promise<{ error: string | null; success: boolean }> {
  if (!input.currentPassword) {
    return {
      error: "Please enter your current password.",
      success: false,
    };
  }

  const issue = validatePasswordPair(
    input.newPassword,
    input.confirmPassword,
    input.currentPassword,
  );
  if (issue) {
    return {
      error: getPasswordValidationErrorMessage(issue),
      success: false,
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user || !user.email) {
    return { error: "You must be signed in.", success: false };
  }

  const { data: verified, error: verifyError } =
    await supabase.auth.signInWithPassword({
      email: user.email,
      password: input.currentPassword,
    });

  if (verifyError || !verified.user || verified.user.id !== user.id) {
    return { error: "Current password is incorrect.", success: false };
  }

  const { error: updateError } = await supabase.auth.updateUser({
    password: input.newPassword,
  });

  if (updateError) {
    return {
      error: updateError.message || "Could not update password.",
      success: false,
    };
  }

  revalidatePath("/settings");
  return { error: null, success: true };
}
