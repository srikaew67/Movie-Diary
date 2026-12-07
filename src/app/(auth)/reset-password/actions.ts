"use server";

import { revalidatePath } from "next/cache";

import {
  getPasswordValidationErrorMessage,
  validatePasswordPair,
} from "@/lib/password";
import { isUserAllowlisted } from "@/lib/supabase/allowlist";
import { createClient } from "@/lib/supabase/server";

export interface ResetPasswordActionInput {
  newPassword: string;
  confirmPassword: string;
}

/**
 * Sets a new password for a user holding an active allowlisted recovery session.
 */
export async function resetPasswordAction(
  input: ResetPasswordActionInput,
): Promise<{ error: string | null; success: boolean }> {
  const issue = validatePasswordPair(input.newPassword, input.confirmPassword);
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

  if (authError || !user) {
    return {
      error: "Your password reset session has expired. Please request a new link.",
      success: false,
    };
  }

  const allowlisted = await isUserAllowlisted(supabase);
  if (!allowlisted) {
    return {
      error: "This account is not authorized to access Movie Diary.",
      success: false,
    };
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

  revalidatePath("/");
  revalidatePath("/settings");

  return { error: null, success: true };
}
