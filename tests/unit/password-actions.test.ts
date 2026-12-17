// @vitest-environment node

import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockCreateClient = vi.fn();
const mockCreateAdminClient = vi.fn();
const mockHeaders = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  createClient: () => mockCreateClient(),
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => mockCreateAdminClient(),
}));

vi.mock("next/headers", () => ({
  headers: () => mockHeaders(),
}));

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  redirect: vi.fn(),
}));

import { GET as authCallbackGet } from "@/app/auth/callback/route";
import { requestPasswordResetAction } from "@/app/(auth)/login/actions";
import { resetPasswordAction } from "@/app/(auth)/reset-password/actions";
import { changePasswordAction } from "@/app/(app)/settings/actions";

function createResetFormData(identifier: string): FormData {
  const formData = new FormData();
  formData.set("identifier", identifier);
  return formData;
}

describe("changePasswordAction", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects unauthenticated requests", async () => {
    mockCreateClient.mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: null }, error: null }),
      },
    });

    const result = await changePasswordAction({
      currentPassword: "OldPassword123!",
      newPassword: "NewPassword123!",
      confirmPassword: "NewPassword123!",
    });

    expect(result).toEqual({
      error: "You must be signed in.",
      success: false,
    });
  });

  it("validates length, mismatch, and reuse before hitting Supabase", async () => {
    const shortResult = await changePasswordAction({
      currentPassword: "OldPassword123!",
      newPassword: "short",
      confirmPassword: "short",
    });
    expect(shortResult.success).toBe(false);
    expect(shortResult.error).toMatch(/8/);

    const mismatchResult = await changePasswordAction({
      currentPassword: "OldPassword123!",
      newPassword: "NewPassword123!",
      confirmPassword: "DifferentPassword!",
    });
    expect(mismatchResult.success).toBe(false);
    expect(mismatchResult.error).toMatch(/match/i);

    const sameResult = await changePasswordAction({
      currentPassword: "SamePassword123!",
      newPassword: "SamePassword123!",
      confirmPassword: "SamePassword123!",
    });
    expect(sameResult.success).toBe(false);
    expect(sameResult.error).toMatch(/different/i);

    expect(mockCreateClient).not.toHaveBeenCalled();
  });

  it("rejects incorrect current password without updating the password", async () => {
    const signInWithPassword = vi.fn().mockResolvedValue({
      data: { user: null, session: null },
      error: { message: "Invalid login credentials" },
    });
    const updateUser = vi.fn();

    mockCreateClient.mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: { id: "user-1", email: "owner@moviediary.test" } },
          error: null,
        }),
        signInWithPassword,
        updateUser,
      },
    });

    const result = await changePasswordAction({
      currentPassword: "WrongPassword!",
      newPassword: "NewPassword123!",
      confirmPassword: "NewPassword123!",
    });

    expect(signInWithPassword).toHaveBeenCalledWith({
      email: "owner@moviediary.test",
      password: "WrongPassword!",
    });
    expect(updateUser).not.toHaveBeenCalled();
    expect(result).toEqual({
      error: "Current password is incorrect.",
      success: false,
    });
  });

  it("verifies current password and updates password via Supabase auth", async () => {
    const signInWithPassword = vi.fn().mockResolvedValue({
      data: {
        user: { id: "user-1", email: "owner@moviediary.test" },
        session: {},
      },
      error: null,
    });
    const updateUser = vi.fn().mockResolvedValue({
      data: { user: { id: "user-1" } },
      error: null,
    });

    mockCreateClient.mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: { id: "user-1", email: "owner@moviediary.test" } },
          error: null,
        }),
        signInWithPassword,
        updateUser,
      },
    });

    const result = await changePasswordAction({
      currentPassword: "OldPassword123!",
      newPassword: "NewPassword123!",
      confirmPassword: "NewPassword123!",
    });

    expect(updateUser).toHaveBeenCalledWith({ password: "NewPassword123!" });
    expect(result).toEqual({ error: null, success: true });
  });
});

describe("requestPasswordResetAction", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockHeaders.mockResolvedValue(
      new Headers({
        host: "diary.example.com",
        "x-forwarded-proto": "https",
      }),
    );
  });

  it("resolves account name via allowed_users and calls resetPasswordForEmail with callback redirect", async () => {
    const not = vi.fn().mockResolvedValue({
      data: [{ email: "owner@moviediary.test", username: "TNK" }],
      error: null,
    });
    mockCreateAdminClient.mockReturnValue({
      from: vi.fn(() => ({ select: vi.fn(() => ({ not })) })),
    });

    const resetPasswordForEmail = vi.fn().mockResolvedValue({ error: null });
    mockCreateClient.mockResolvedValue({
      auth: { resetPasswordForEmail },
    });

    const result = await requestPasswordResetAction(
      { error: null, sent: false },
      createResetFormData("tnk"),
    );

    expect(resetPasswordForEmail).toHaveBeenCalledWith("owner@moviediary.test", {
      redirectTo: "https://diary.example.com/auth/callback?next=/reset-password",
    });
    expect(result).toEqual({ error: null, sent: true });
  });

  it("does not leak allowlist membership or send reset emails for unknown users", async () => {
    const not = vi.fn().mockResolvedValue({
      data: [{ email: "owner@moviediary.test", username: "TNK" }],
      error: null,
    });
    const ilike = vi.fn(() => ({
      maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
    }));
    mockCreateAdminClient.mockReturnValue({
      from: vi.fn(() => ({
        select: vi.fn(() => ({ not, ilike })),
      })),
    });

    const resetPasswordForEmail = vi.fn();
    mockCreateClient.mockResolvedValue({
      auth: { resetPasswordForEmail },
    });

    const unknownUsernameResult = await requestPasswordResetAction(
      { error: null, sent: false },
      createResetFormData("stranger"),
    );
    expect(unknownUsernameResult).toEqual({ error: null, sent: true });

    const unknownEmailResult = await requestPasswordResetAction(
      { error: null, sent: false },
      createResetFormData("stranger@example.com"),
    );
    expect(unknownEmailResult).toEqual({ error: null, sent: true });
    expect(resetPasswordForEmail).not.toHaveBeenCalled();
  });
});

describe("resetPasswordAction", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("updates password for authenticated allowlisted recovery session", async () => {
    const updateUser = vi.fn().mockResolvedValue({
      data: { user: { id: "user-1" } },
      error: null,
    });
    const maybeSingle = vi.fn().mockResolvedValue({
      data: { email: "owner@moviediary.test" },
      error: null,
    });

    mockCreateClient.mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: { id: "user-1", email: "owner@moviediary.test" } },
          error: null,
        }),
        updateUser,
      },
      from: vi.fn(() => ({
        select: vi.fn(() => ({
          limit: vi.fn(() => ({ maybeSingle })),
        })),
      })),
    });

    const result = await resetPasswordAction({
      newPassword: "RecoveredPassword123!",
      confirmPassword: "RecoveredPassword123!",
    });

    expect(updateUser).toHaveBeenCalledWith({
      password: "RecoveredPassword123!",
    });
    expect(result).toEqual({ error: null, success: true });
  });

  it("rejects unauthenticated requests", async () => {
    mockCreateClient.mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: null },
          error: null,
        }),
      },
    });

    const result = await resetPasswordAction({
      newPassword: "RecoveredPassword123!",
      confirmPassword: "RecoveredPassword123!",
    });

    expect(result.success).toBe(false);
    expect(result.error).toBeTruthy();
  });
});

describe("GET /auth/callback", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it.each([
    ["//external.invalid", "/reset-password"],
    [String.raw`/\external.invalid`, "/reset-password"],
    ["/reset-password?source=recovery", "/reset-password?source=recovery"],
  ])(
    "keeps a successful code callback on the app origin (%s)",
    async (next, destination) => {
      const exchangeCodeForSession = vi.fn().mockResolvedValue({ error: null });
      const maybeSingle = vi.fn().mockResolvedValue({
        data: { email: "owner@moviediary.test" },
        error: null,
      });

      mockCreateClient.mockResolvedValue({
        auth: {
          exchangeCodeForSession,
          signOut: vi.fn(),
        },
        from: vi.fn(() => ({
          select: vi.fn(() => ({
            limit: vi.fn(() => ({ maybeSingle })),
          })),
        })),
      });

      const callback = new URL("http://localhost:3000/auth/callback");
      callback.search = new URLSearchParams({
        code: "pkce-code-123",
        next,
      }).toString();
      const response = await authCallbackGet(new NextRequest(callback));

      expect(exchangeCodeForSession).toHaveBeenCalledWith("pkce-code-123");
      expect(response.status).toBe(307);
      expect(response.headers.get("location")).toBe(
        `http://localhost:3000${destination}`,
      );
    },
  );

  it.each([true, false])(
    "checks the allowlist after OTP exchange (%s)",
    async (allowlisted) => {
      const verifyOtp = vi.fn().mockResolvedValue({ error: null });
      const signOut = vi.fn();
      const maybeSingle = vi.fn().mockResolvedValue({
        data: allowlisted ? { email: "owner@moviediary.test" } : null,
        error: null,
      });
      mockCreateClient.mockResolvedValue({
        auth: { verifyOtp, signOut },
        from: vi.fn(() => ({
          select: vi.fn(() => ({ limit: vi.fn(() => ({ maybeSingle })) })),
        })),
      });

      const callback = new URL("http://localhost:3000/auth/callback");
      callback.search = new URLSearchParams({
        token_hash: "recovery-token",
        type: "recovery",
        next: "/reset-password?source=email",
      }).toString();
      const response = await authCallbackGet(new NextRequest(callback));

      expect(verifyOtp).toHaveBeenCalledWith({
        token_hash: "recovery-token",
        type: "recovery",
      });
      expect(signOut).toHaveBeenCalledTimes(allowlisted ? 0 : 1);
      expect(response.headers.get("location")).toBe(
        allowlisted
          ? "http://localhost:3000/reset-password?source=email"
          : "http://localhost:3000/login",
      );
    },
  );

  it("redirects to /forgot-password?error=expired when code exchange fails", async () => {
    mockCreateClient.mockResolvedValue({
      auth: {
        exchangeCodeForSession: vi
          .fn()
          .mockResolvedValue({ error: { message: "Token expired" } }),
      },
    });

    const request = new NextRequest(
      "http://localhost:3000/auth/callback?code=expired-code&next=/reset-password",
    );
    const response = await authCallbackGet(request);

    expect(response.status).toBe(307);
    const location = new URL(response.headers.get("location")!);
    expect(location.pathname).toBe("/forgot-password");
    expect(location.searchParams.get("error")).toBe("expired");
  });
});
