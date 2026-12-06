export const SESSION_MAX_AGE_SECONDS = 7 * 24 * 60 * 60;

export interface SessionCookieOptions {
  domain?: string;
  expires?: Date;
  httpOnly?: boolean;
  maxAge?: number;
  partitioned?: boolean;
  path?: string;
  priority?: "low" | "medium" | "high";
  sameSite?: boolean | "lax" | "strict" | "none";
  secure?: boolean;
}

/**
 * Caps Supabase auth cookie lifetimes to 7 days (`SESSION_MAX_AGE_SECONDS`),
 * overriding `@supabase/ssr`'s hardcoded 400-day default while keeping
 * cookie deletions (`maxAge === 0`) untouched.
 */
export function withSessionCookieOptions<T extends SessionCookieOptions>(
  options?: T,
): T & { maxAge: number } {
  if (options?.maxAge === 0) {
    return options as T & { maxAge: number };
  }

  return {
    ...(options as T),
    maxAge: SESSION_MAX_AGE_SECONDS,
  };
}

export function parseBrowserCookies(
  cookieHeader: string,
): Array<{ name: string; value: string }> {
  if (!cookieHeader) {
    return [];
  }

  const parsed: Array<{ name: string; value: string }> = [];
  for (const part of cookieHeader.split(";")) {
    const eqIndex = part.indexOf("=");
    if (eqIndex <= 0) {
      continue;
    }

    const name = part.slice(0, eqIndex).trim();
    if (!name) {
      continue;
    }

    let rawValue = part.slice(eqIndex + 1).trim();
    if (
      rawValue.length >= 2 &&
      rawValue.startsWith('"') &&
      rawValue.endsWith('"')
    ) {
      rawValue = rawValue.slice(1, -1);
    }

    try {
      parsed.push({ name, value: decodeURIComponent(rawValue) });
    } catch {
      parsed.push({ name, value: rawValue });
    }
  }

  return parsed;
}

export function serializeBrowserCookie(
  name: string,
  value: string,
  options?: SessionCookieOptions,
): string {
  const segments = [`${name}=${encodeURIComponent(value)}`];

  if (options?.maxAge !== undefined && Number.isFinite(options.maxAge)) {
    segments.push(`Max-Age=${Math.floor(options.maxAge)}`);
  }

  if (options?.domain) {
    segments.push(`Domain=${options.domain}`);
  }

  if (options?.path) {
    segments.push(`Path=${options.path}`);
  }

  if (options?.expires instanceof Date) {
    segments.push(`Expires=${options.expires.toUTCString()}`);
  }

  if (options?.sameSite !== undefined && options.sameSite !== false) {
    const sameSiteValue =
      options.sameSite === true
        ? "Strict"
        : options.sameSite === "strict"
          ? "Strict"
          : options.sameSite === "none"
            ? "None"
            : "Lax";
    segments.push(`SameSite=${sameSiteValue}`);
  }

  if (options?.secure) {
    segments.push("Secure");
  }

  if (options?.partitioned) {
    segments.push("Partitioned");
  }

  return segments.join("; ");
}
