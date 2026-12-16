export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;

export type PasswordValidationIssue =
  "too_short" | "too_long" | "mismatch" | "same_as_current";

export function validatePasswordPair(
  newPassword: string,
  confirmPassword: string,
  currentPassword?: string,
): PasswordValidationIssue | null {
  if (newPassword.length < PASSWORD_MIN_LENGTH) {
    return "too_short";
  }

  if (newPassword.length > PASSWORD_MAX_LENGTH) {
    return "too_long";
  }

  if (newPassword !== confirmPassword) {
    return "mismatch";
  }

  if (currentPassword !== undefined && newPassword === currentPassword) {
    return "same_as_current";
  }

  return null;
}

export function getPasswordValidationErrorMessage(
  issue: PasswordValidationIssue,
): string {
  switch (issue) {
    case "too_short":
      return `Password must be at least ${PASSWORD_MIN_LENGTH} characters.`;
    case "too_long":
      return `Password must be ${PASSWORD_MAX_LENGTH} characters or fewer.`;
    case "mismatch":
      return "New passwords do not match.";
    case "same_as_current":
      return "New password must be different from your current password.";
  }
}

export interface PasswordValidationMessages {
  passwordTooShort: string;
  passwordTooLong: string;
  passwordMismatch: string;
  passwordSameAsCurrent: string;
}

export function getLocalizedPasswordIssueMessage(
  issue: PasswordValidationIssue,
  messages: PasswordValidationMessages,
): string {
  switch (issue) {
    case "too_short":
      return messages.passwordTooShort;
    case "too_long":
      return messages.passwordTooLong;
    case "mismatch":
      return messages.passwordMismatch;
    case "same_as_current":
      return messages.passwordSameAsCurrent;
  }
}

export function resolveSafeNextUrl(
  nextParam: string | null,
  requestUrl: string,
): URL {
  const base = new URL(requestUrl);
  const fallback = new URL("/reset-password", base);
  const path = nextParam?.trim();
  if (!path?.startsWith("/") || path.startsWith("//")) {
    return fallback;
  }

  try {
    const destination = new URL(path, base);
    return destination.origin === base.origin ? destination : fallback;
  } catch {
    return fallback;
  }
}
