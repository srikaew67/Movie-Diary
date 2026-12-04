"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { createClient } from "@/lib/supabase/server";

export interface UpdateProfileActionInput {
  display_name: string;
  accent_color: string;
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
});

/**
 * Updates the current authenticated user's profile (`display_name`, `accent_color`)
 * scoped to `id = user.id` to satisfy `profiles_update` RLS, then revalidates
 * profile-displaying routes.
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

  const { error: updateError } = await supabase
    .from("profiles")
    .update({
      display_name: parsed.data.display_name,
      accent_color: parsed.data.accent_color,
    })
    .eq("id", user.id);

  if (updateError) {
    return { error: `Failed to update profile: ${updateError.message}` };
  }

  revalidatePath("/settings");
  revalidatePath("/");
  revalidatePath("/stats");
  revalidatePath("/watchlist");

  return { error: null, success: true };
}
