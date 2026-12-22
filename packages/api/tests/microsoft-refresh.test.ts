import { microsoftRefresh } from "@bmc/auth/microsoft";
import { afterEach, describe, expect, it, vi } from "vitest";

describe("microsoftRefresh", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("asks for all the login has granted, be it calendar, calls or both", async () => {
    const fetch = vi.fn<typeof globalThis.fetch>(() =>
      Promise.resolve(
        Response.json({
          access_token: "fresh",
          expires_in: 3600,
          refresh_token: "next",
        })
      )
    );
    vi.stubGlobal("fetch", fetch);

    const tokens = await microsoftRefresh({
      clientId: "client",
      clientSecret: "secret",
    })("old");

    expect(tokens).toMatchObject({
      accessToken: "fresh",
      refreshToken: "next",
    });
    const body = new URLSearchParams(String(fetch.mock.calls[0]?.[1]?.body));
    expect(body.get("refresh_token")).toBe("old");
    expect(body.get("scope")).toBe(
      "https://graph.microsoft.com/.default offline_access"
    );
  });
});
