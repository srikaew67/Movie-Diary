import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockChangePasswordAction = vi.fn();
const mockRequestPasswordResetAction = vi.fn();
const mockResetPasswordAction = vi.fn();
const mockPush = vi.fn();
const mockRefresh = vi.fn();

vi.mock("@/app/(app)/settings/actions", () => ({
  changePasswordAction: (input: unknown) => mockChangePasswordAction(input),
}));

vi.mock("@/app/(auth)/login/actions", () => ({
  signInAction: vi.fn(),
  requestPasswordResetAction: (prev: unknown, formData: FormData) =>
    mockRequestPasswordResetAction(prev, formData),
}));

vi.mock("@/app/(auth)/reset-password/actions", () => ({
  resetPasswordAction: (input: unknown) => mockResetPasswordAction(input),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: mockPush,
    refresh: mockRefresh,
  }),
}));

import { ForgotPasswordForm } from "@/app/(auth)/forgot-password/forgot-password-form";
import { LoginForm } from "@/app/(auth)/login/login-form";
import { ResetPasswordForm } from "@/app/(auth)/reset-password/reset-password-form";
import { ChangePasswordForm } from "@/app/(app)/settings/change-password-form";

describe("Password management forms", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("LoginForm includes a Forgot password link to /forgot-password", () => {
    render(<LoginForm />);

    const link = screen.getByRole("link", { name: /forgot password/i });
    expect(link).toHaveAttribute("href", "/forgot-password");
  });

  it("ChangePasswordForm validates password match locally and submits valid change", async () => {
    mockChangePasswordAction.mockResolvedValue({ error: null, success: true });

    render(<ChangePasswordForm />);

    fireEvent.change(screen.getByLabelText(/current password/i), {
      target: { value: "OldPassword123!" },
    });
    fireEvent.change(screen.getByLabelText(/^new password$/i), {
      target: { value: "NewPassword123!" },
    });
    fireEvent.change(screen.getByLabelText(/confirm new password/i), {
      target: { value: "Mismatch123!" },
    });
    fireEvent.click(screen.getByRole("button", { name: /update password/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/match/i);
    const confirm = screen.getByLabelText(/confirm new password/i);
    expect(confirm).toHaveFocus();
    expect(confirm).toHaveAccessibleDescription(/match/i);
    expect(confirm).toHaveAttribute("aria-invalid", "true");
    expect(mockChangePasswordAction).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText(/confirm new password/i), {
      target: { value: "NewPassword123!" },
    });
    fireEvent.click(screen.getByRole("button", { name: /update password/i }));

    await waitFor(() => {
      expect(mockChangePasswordAction).toHaveBeenCalledWith({
        currentPassword: "OldPassword123!",
        newPassword: "NewPassword123!",
        confirmPassword: "NewPassword123!",
      });
    });

    expect(await screen.findByRole("status")).toHaveTextContent(
      /password updated/i,
    );
  });

  it("ForgotPasswordForm submits identifier and displays reset link sent status", async () => {
    mockRequestPasswordResetAction.mockResolvedValue({
      error: null,
      sent: true,
    });

    render(<ForgotPasswordForm />);

    fireEvent.change(screen.getByLabelText(/account name/i), {
      target: { value: "tnk" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: /send reset link/i }),
    );

    expect(await screen.findByRole("status")).toHaveTextContent(/reset link/i);
  });

  it("ResetPasswordForm submits new password and navigates to /", async () => {
    mockResetPasswordAction.mockResolvedValue({ error: null, success: true });

    render(<ResetPasswordForm userEmail="srikaew@gmail.com" />);

    expect(screen.getByText(/srikaew@gmail\.com/i)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/^new password$/i), {
      target: { value: "BrandNewPass123!" },
    });
    fireEvent.change(screen.getByLabelText(/confirm new password/i), {
      target: { value: "BrandNewPass123!" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: /save new password/i }),
    );

    await waitFor(() => {
      expect(mockResetPasswordAction).toHaveBeenCalledWith({
        newPassword: "BrandNewPass123!",
        confirmPassword: "BrandNewPass123!",
      });
    });

    expect(await screen.findByRole("status")).toHaveTextContent(
      /password updated/i,
    );
    expect(mockPush).toHaveBeenCalledWith("/");
    expect(mockRefresh).toHaveBeenCalledTimes(1);
  });
});
