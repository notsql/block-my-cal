import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  finishOneDriveSignIn,
  oneDriveSignInUrl,
} from "@/lib/onedrive-sign-in";

const EVENT_ID = "evt_01jh0000000000000000000000";
const REDIRECT = `${window.location.origin}/connect/onedrive`;
const CHALLENGE = /^[\w-]{43}$/u;

const fetchMock = vi.fn<typeof fetch>();

const start = async (drive: object): Promise<URL> => {
  fetchMock.mockResolvedValueOnce(Response.json(drive));

  return new URL(
    await oneDriveSignInUrl({
      clientId: "client-1",
      eventId: EVENT_ID,
      graphToken: "graph-1",
      loginHint: "alice@contoso.com",
    })
  );
};

const personal = {
  driveType: "personal",
  webUrl: "https://abc.microsoftpersonalcontent.com/x",
};
const work = {
  driveType: "business",
  webUrl: "https://contoso-my.sharepoint.com/personal/alice/Documents",
};

const stateOf = (url: URL): string => url.searchParams.get("state") ?? "";

describe("OneDrive sign-in", () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
  });

  it("asks a personal account for read-only OneDrive", async () => {
    const url = await start(personal);

    expect(url.origin + url.pathname).toBe(
      "https://login.microsoftonline.com/consumers/oauth2/v2.0/authorize"
    );
    expect(url.searchParams.get("client_id")).toBe("client-1");
    expect(url.searchParams.get("scope")).toBe("OneDrive.ReadOnly");
    expect(url.searchParams.get("redirect_uri")).toBe(REDIRECT);
    expect(url.searchParams.get("login_hint")).toBe("alice@contoso.com");
    expect(url.searchParams.get("code_challenge_method")).toBe("S256");
    expect(url.searchParams.get("code_challenge")).toMatch(CHALLENGE);
  });

  it("asks a work account for its own OneDrive address", async () => {
    const url = await start(work);

    expect(url.pathname).toBe("/organizations/oauth2/v2.0/authorize");
    expect(url.searchParams.get("scope")).toBe(
      "https://contoso-my.sharepoint.com/MyFiles.Read"
    );
  });

  it("refuses a work drive that is not on SharePoint", async () => {
    await expect(
      start({ driveType: "business", webUrl: "https://contoso.example/x" })
    ).rejects.toThrow("OneDrive");
  });

  it("swaps the code for a token, once", async () => {
    const state = stateOf(await start(work));
    fetchMock.mockResolvedValueOnce(Response.json({ access_token: "pick-1" }));

    expect(await finishOneDriveSignIn({ code: "code-1", state })).toEqual({
      eventId: EVENT_ID,
      pickerUrl:
        "https://contoso-my.sharepoint.com/_layouts/15/FilePicker.aspx",
      token: "pick-1",
    });

    const [url, init] = fetchMock.mock.calls[1] ?? [];
    const body = new URLSearchParams(String(init?.body));
    expect(url).toBe(
      "https://login.microsoftonline.com/organizations/oauth2/v2.0/token"
    );
    expect(body.get("code")).toBe("code-1");
    expect(body.get("redirect_uri")).toBe(REDIRECT);
    expect(body.get("code_verifier")).not.toBe(null);

    expect(await finishOneDriveSignIn({ code: "code-1", state })).toEqual({
      eventId: null,
      pickerUrl: null,
      token: null,
    });
  });

  it("opens the personal picker for a personal account", async () => {
    const state = stateOf(await start(personal));
    fetchMock.mockResolvedValueOnce(Response.json({ access_token: "pick-1" }));

    expect(await finishOneDriveSignIn({ code: "code-1", state })).toMatchObject(
      { pickerUrl: "https://onedrive.live.com/picker" }
    );
  });

  it("ignores an answer to a sign-in it did not start", async () => {
    await start(personal);

    expect(
      await finishOneDriveSignIn({ code: "code-1", state: "someone-else" })
    ).toMatchObject({ token: null });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("gives no token when the organiser declines, or Microsoft refuses", async () => {
    const declined = stateOf(await start(personal));
    expect(await finishOneDriveSignIn({ state: declined })).toEqual({
      eventId: EVENT_ID,
      pickerUrl: null,
      token: null,
    });

    const refused = stateOf(await start(personal));
    fetchMock.mockResolvedValueOnce(
      Response.json({ error: "invalid_grant" }, { status: 400 })
    );
    expect(
      await finishOneDriveSignIn({ code: "code-1", state: refused })
    ).toEqual({ eventId: EVENT_ID, pickerUrl: null, token: null });
  });
});
