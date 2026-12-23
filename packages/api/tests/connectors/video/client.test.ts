import { describe, expect, it, vi } from "vitest";

import { VideoAccessError } from "../../../src/connectors/video/client";
import { createGoogleMeet } from "../../../src/connectors/video/google-meet";
import { createMicrosoftTeams } from "../../../src/connectors/video/microsoft-teams";

const ACCOUNT = { id: "acc_01", userId: "usr_01" };
const MEET_URL = "https://meet.google.com/abc-mnop-xyz";
const TEAMS_URL = "https://teams.microsoft.com/l/meetup-join/abc";
const CALL = {
  subject: "Committee interviews: Gina",
  startsAt: new Date("2027-01-11T01:00:00Z"),
  endsAt: new Date("2027-01-11T01:30:00Z"),
};

const answering = (status: number, body: object = {}) =>
  vi.fn<typeof globalThis.fetch>(() =>
    Promise.resolve(new Response(JSON.stringify(body), { status }))
  );

const getAccessToken = () => Promise.resolve("token-1");

const sentBy = (fetch: ReturnType<typeof answering>) => {
  const [url, init] = fetch.mock.calls[0] ?? [];

  return {
    url,
    method: init?.method,
    token: new Headers(init?.headers).get("Authorization"),
    body: JSON.parse(String(init?.body)),
  };
};

describe("createGoogleMeet", () => {
  it("makes a call anyone with the link can join, as its owner may not be there", async () => {
    const fetch = answering(200, { meetingUri: MEET_URL });

    const url = await createGoogleMeet({ fetch, getAccessToken }).create(
      ACCOUNT,
      CALL
    );

    expect(url).toBe(MEET_URL);
    expect(sentBy(fetch)).toEqual({
      url: "https://meet.googleapis.com/v2/spaces",
      method: "POST",
      token: "Bearer token-1",
      body: { config: { accessType: "OPEN" } },
    });
  });
});

describe("createMicrosoftTeams", () => {
  it("makes a call on no calendar that lets everyone past the lobby", async () => {
    const fetch = answering(201, { joinWebUrl: TEAMS_URL });

    const url = await createMicrosoftTeams({ fetch, getAccessToken }).create(
      ACCOUNT,
      CALL
    );

    expect(url).toBe(TEAMS_URL);
    expect(sentBy(fetch)).toEqual({
      url: "https://graph.microsoft.com/v1.0/me/onlineMeetings",
      method: "POST",
      token: "Bearer token-1",
      body: {
        subject: "Committee interviews: Gina",
        startDateTime: "2027-01-11T01:00:00.000Z",
        endDateTime: "2027-01-11T01:30:00.000Z",
        lobbyBypassSettings: { scope: "everyone" },
      },
    });
  });
});

describe.each([
  ["Google Meet", createGoogleMeet],
  ["Microsoft Teams", createMicrosoftTeams],
])("%s", (_name, createClient) => {
  it.each([401, 403])("reports lost access with %i", async (status) => {
    const client = createClient({ fetch: answering(status), getAccessToken });

    await expect(client.create(ACCOUNT, CALL)).rejects.toBeInstanceOf(
      VideoAccessError
    );
  });

  it("reports a refused token refresh as lost access", async () => {
    const client = createClient({
      fetch: answering(200),
      getAccessToken: () => Promise.reject(new Error("invalid_grant")),
    });

    await expect(client.create(ACCOUNT, CALL)).rejects.toBeInstanceOf(
      VideoAccessError
    );
  });

  it("treats throttling as an ordinary failure to retry", async () => {
    const failure = await createClient({
      fetch: answering(429),
      getAccessToken,
    })
      .create(ACCOUNT, CALL)
      .catch((error: unknown) => error);

    expect(failure).toBeInstanceOf(Error);
    expect(failure).not.toBeInstanceOf(VideoAccessError);
  });
});
