import { beforeEach, describe, expect, it, vi } from "vitest";

import { authClient } from "@/lib/auth-client";
import { signedInEmail } from "@/lib/signed-in-email";

vi.mock("@/lib/auth-client", () => ({
  authClient: { getSession: vi.fn() },
}));

const session = vi.mocked(authClient.getSession);

describe("signedInEmail", () => {
  beforeEach(() => {
    session.mockReset();
  });

  it("gives the signed-in email address", async () => {
    session.mockResolvedValue({
      data: { user: { email: "ada@example.com" } },
      error: null,
    } as never);

    expect(await signedInEmail()).toBe("ada@example.com");
  });

  it("gives null when nobody is signed in", async () => {
    session.mockResolvedValue({ data: null, error: null } as never);

    expect(await signedInEmail()).toBeNull();
  });

  it("fails rather than guess when the session can't be checked", async () => {
    session.mockResolvedValue({
      data: null,
      error: { status: 0, statusText: "Failed to fetch" },
    } as never);

    await expect(signedInEmail()).rejects.toThrow(Error);
  });
});
