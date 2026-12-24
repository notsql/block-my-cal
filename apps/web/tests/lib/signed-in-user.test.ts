import { beforeEach, describe, expect, it, vi } from "vitest";

import { authClient } from "@/lib/auth-client";
import { signedInUser } from "@/lib/signed-in-user";

vi.mock("@/lib/auth-client", () => ({
  authClient: { getSession: vi.fn() },
}));

const session = vi.mocked(authClient.getSession);

describe("signedInUser", () => {
  beforeEach(() => {
    session.mockReset();
  });

  it("gives the signed-in user", async () => {
    session.mockResolvedValue({
      data: { user: { email: "ada@example.com" } },
      error: null,
    } as never);

    expect(await signedInUser()).toEqual({ email: "ada@example.com" });
  });

  it("gives null when nobody is signed in", async () => {
    session.mockResolvedValue({ data: null, error: null } as never);

    expect(await signedInUser()).toBeNull();
  });

  it("fails rather than guess when the session can't be checked", async () => {
    session.mockResolvedValue({
      data: null,
      error: { status: 0, statusText: "Failed to fetch" },
    } as never);

    await expect(signedInUser()).rejects.toThrow(Error);
  });
});
