import { fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { authClient } from "@/lib/auth-client";
import { LoginPanel } from "@/routes/login/-components/login-panel";

import { renderWithRouter } from "../../../render-with-router";

vi.mock("@/lib/auth-client", () => ({
  authClient: {
    signIn: { email: vi.fn() },
    signUp: { email: vi.fn() },
  },
}));

describe("LoginPanel", () => {
  it("signs in by default", async () => {
    renderWithRouter(<LoginPanel mode="signin" />);

    await screen.findByRole("heading", { name: "Sign in" });
    screen.getByRole("link", { name: "Create an account" });
    screen.getByLabelText("Email");
    screen.getByLabelText("Password");
  });

  it("creates an account when asked to", async () => {
    renderWithRouter(<LoginPanel mode="signup" />);

    await screen.findByRole("heading", { name: "Create your account" });
    screen.getByLabelText("Name");
    screen.getByRole("link", { name: "Sign in instead" });
  });

  it("points new accounts to the terms and privacy policy", async () => {
    renderWithRouter(<LoginPanel mode="signup" />);

    const terms = await screen.findByRole("link", { name: "Terms of service" });
    const privacy = screen.getByRole("link", { name: "Privacy policy" });

    expect(terms.getAttribute("href")).toBe("/terms");
    expect(privacy.getAttribute("href")).toBe("/privacy");
  });

  it("names the button for what it does", async () => {
    renderWithRouter(<LoginPanel mode="signup" />);

    const button = await screen.findByRole("button", {
      name: "Create account",
    });

    expect(button.getAttribute("type")).toBe("submit");
  });

  const signInFailing = async (error: {
    message?: string;
    statusText: string;
  }) => {
    vi.mocked(authClient.signIn.email).mockImplementationOnce(
      async (_body, options) => {
        await options?.onError?.({ error } as never);
        return { data: null, error } as never;
      }
    );
    renderWithRouter(<LoginPanel mode="signin" />);

    fireEvent.change(await screen.findByLabelText("Email"), {
      target: { value: "nobody@example.com" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "wrong-password" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

    return await screen.findByRole("alert");
  };

  it("shows the server's reason when sign-in is refused", async () => {
    const alert = await signInFailing({
      message: "Invalid email or password",
      statusText: "Unauthorized",
    });

    expect(alert.textContent).toBe("Invalid email or password");
  });

  it("never shows a raw HTTP status when the server gives no reason", async () => {
    const alert = await signInFailing({ statusText: "Not Found" });

    expect(alert.textContent).toBe(
      "We couldn't reach notcal. Check your connection and try again."
    );
  });

  it("returns to where the visitor came from after signing in", async () => {
    vi.mocked(authClient.signIn.email).mockImplementationOnce(
      async (_body, options) => {
        await options?.onSuccess?.({} as never);
        return { data: null, error: null } as never;
      }
    );
    const { router } = renderWithRouter(
      <LoginPanel mode="signin" redirect="/invite/tok_abc" />
    );

    fireEvent.change(await screen.findByLabelText("Email"), {
      target: { value: "ada@example.com" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "correct-horse" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

    await waitFor(() => {
      expect(router.state.location.pathname).toBe("/invite/tok_abc");
    });
  });

  it("keeps the return path when switching to sign-up", async () => {
    renderWithRouter(<LoginPanel mode="signin" redirect="/invite/tok_abc" />);

    const link = await screen.findByRole("link", { name: "Create an account" });

    expect(link.getAttribute("href")).toBe(
      "/login?mode=signup&redirect=%2Finvite%2Ftok_abc"
    );
  });
});
