import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";

import { resolveSafeNextPath } from "@/lib/password";
import { isUserAllowlisted } from "@/lib/supabase/allowlist";
import { createClient } from "@/lib/supabase/server";

const ALLOWED_OTP_TYPES = new Set<EmailOtpType>([
  "recovery",
  "email",
  "magiclink",
]);

/**
 * Handles Supabase auth email callbacks (password recovery PKCE `?code=`
 * or `?token_hash=&type=recovery`), enforces the member allowlist, and
 * forwards the authenticated session to the requested internal route.
 */
export async function GET(request: NextRequest): Promise<NextResponse> {
  const { searchParams } = request.nextUrl;
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const otpType = searchParams.get("type");
  const nextPath = resolveSafeNextPath(
    searchParams.get("next"),
    "/reset-password",
  );

  const expiredRedirect = NextResponse.redirect(
    new URL("/forgot-password?error=expired", request.url),
  );

  const supabase = await createClient();

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      return expiredRedirect;
    }
  } else if (
    tokenHash &&
    otpType &&
    ALLOWED_OTP_TYPES.has(otpType as EmailOtpType)
  ) {
    const { error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: otpType as EmailOtpType,
    });
    if (error) {
      return expiredRedirect;
    }
  } else {
    return expiredRedirect;
  }

  const allowlisted = await isUserAllowlisted(supabase);
  if (!allowlisted) {
    await supabase.auth.signOut();
    return NextResponse.redirect(new URL("/login", request.url));
  }

  return NextResponse.redirect(new URL(nextPath, request.url));
}
