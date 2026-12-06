export const ACCOUNT_NAME_REGEX = /^[a-zA-Z0-9._-]{2,40}$/;

export function normalizeAccountName(value: string): string {
  return value.trim();
}

export function isValidAccountName(value: string): boolean {
  return ACCOUNT_NAME_REGEX.test(normalizeAccountName(value));
}
