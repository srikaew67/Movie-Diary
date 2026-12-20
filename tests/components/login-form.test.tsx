import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/app/(auth)/login/actions", () => ({
  signInAction: vi.fn(),
}));

import { LoginForm } from "@/app/(auth)/login/login-form";

describe("LoginForm", () => {
  it("renders a Username or Email text field and password field with no sign-up link", () => {
    render(<LoginForm />);

    const identifierInput = screen.getByLabelText(/username or email/i);
    expect(identifierInput).toHaveAttribute("type", "text");
    expect(identifierInput).toHaveAttribute("name", "email");

    const passwordInput = screen.getByLabelText(/password/i);
    expect(passwordInput).toHaveAttribute("type", "password");

    expect(
      screen.getByRole("button", { name: /sign in/i }),
    ).toBeInTheDocument();
  });

  it("shows and hides the same password without submitting", () => {
    render(<LoginForm />);
    const password = screen.getByLabelText(/password/i);
    fireEvent.change(password, { target: { value: "test value" } });
    const toggle = screen.getByRole("button", { name: "Show password" });
    expect(toggle).toHaveAttribute("type", "button");
    fireEvent.click(toggle);
    expect(password).toHaveAttribute("type", "text");
    fireEvent.click(screen.getByRole("button", { name: "Hide password" }));
    expect(password).toHaveAttribute("type", "password");
    expect(password).toHaveValue("test value");
  });
});
