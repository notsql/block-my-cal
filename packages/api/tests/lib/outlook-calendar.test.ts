import { describe, expect, it, vi } from "vitest";

import type { OutlookMeeting } from "../../src/lib/outlook-calendar";
import {
  createOutlookCalendar,
  OutlookAccessError,
} from "../../src/lib/outlook-calendar";

const ACCOUNT = { id: "acc_01", userId: "usr_01" };
const EVENTS_URL = "https://graph.microsoft.com/v1.0/me/events";
const TEAMS_URL = "https://teams.microsoft.com/l/meetup-join/abc";

const meeting = (values: Partial<OutlookMeeting> = {}): OutlookMeeting => ({
  outlookEventId: null,
  transactionId: "mtg_01",
  summary: "Committee interviews: Gina",
  description: "Arranged with notcal.",
  startsAt: new Date("2027-01-11T01:00:00Z"),
  endsAt: new Date("2027-01-11T01:30:00Z"),
  location: null,
  online: true,
  attendees: ["alice@example.com", "gina@example.com"],
  ...values,
});

const json = (status: number, body: object = {}): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

const outlookWith = (...responses: Response[]) => {
  const fetch = vi.fn<typeof globalThis.fetch>();

  for (const response of responses) {
    fetch.mockResolvedValueOnce(response);
  }

  const getAccessToken = vi.fn(() => Promise.resolve("token-1"));
  const outlook = createOutlookCalendar({ fetch, getAccessToken });

  return { outlook, fetch, getAccessToken };
};

const requestOf = (fetch: ReturnType<typeof vi.fn>, call: number) => {
  const [url, init] = fetch.mock.calls[call] as [string, RequestInit];

  return {
    url,
    method: init.method,
    headers: new Headers(init.headers),
    body: init.body ? JSON.parse(String(init.body)) : undefined,
  };
};

describe("createOutlookCalendar", () => {
  it("creates the event with a Teams link, inviting everyone on it", async () => {
    const { outlook, fetch, getAccessToken } = outlookWith(
      json(201, { id: "AAMk-1", onlineMeeting: { joinUrl: TEAMS_URL } })
    );

    const result = await outlook.upsert(ACCOUNT, meeting());

    expect(result).toEqual({ outlookEventId: "AAMk-1", teamsUrl: TEAMS_URL });
    expect(getAccessToken).toHaveBeenCalledWith(ACCOUNT);
    const sent = requestOf(fetch, 0);
    expect(sent.method).toBe("POST");
    expect(sent.url).toBe(EVENTS_URL);
    expect(sent.headers.get("Authorization")).toBe("Bearer token-1");
    expect(sent.body).toEqual({
      subject: "Committee interviews: Gina",
      body: { contentType: "text", content: "Arranged with notcal." },
      start: { dateTime: "2027-01-11T01:00:00.000", timeZone: "UTC" },
      end: { dateTime: "2027-01-11T01:30:00.000", timeZone: "UTC" },
      attendees: [
        { emailAddress: { address: "alice@example.com" }, type: "required" },
        { emailAddress: { address: "gina@example.com" }, type: "required" },
      ],
      isOnlineMeeting: true,
      onlineMeetingProvider: "teamsForBusiness",
      transactionId: "mtg_01",
    });
  });

  it("updates an event already on the calendar in place", async () => {
    const { outlook, fetch } = outlookWith(
      json(200, { id: "AAMk-1", onlineMeeting: { joinUrl: TEAMS_URL } })
    );

    const result = await outlook.upsert(
      ACCOUNT,
      meeting({ outlookEventId: "AAMk-1" })
    );

    expect(result).toEqual({ outlookEventId: "AAMk-1", teamsUrl: TEAMS_URL });
    const sent = requestOf(fetch, 0);
    expect(sent.method).toBe("PATCH");
    expect(sent.url).toBe(`${EVENTS_URL}/AAMk-1`);
    expect(sent.body.transactionId).toBeUndefined();
  });

  it("makes the event again when it was deleted from the calendar", async () => {
    const { outlook, fetch } = outlookWith(
      json(404),
      json(201, { id: "AAMk-2", onlineMeeting: { joinUrl: TEAMS_URL } })
    );

    const result = await outlook.upsert(
      ACCOUNT,
      meeting({ outlookEventId: "AAMk-1" })
    );

    expect(result.outlookEventId).toBe("AAMk-2");
    expect(requestOf(fetch, 1)).toMatchObject({
      method: "POST",
      url: EVENTS_URL,
    });
  });

  it("puts an in-person meeting in its room, without a Teams link", async () => {
    const { outlook, fetch } = outlookWith(
      json(201, { id: "AAMk-1", onlineMeeting: null })
    );

    const result = await outlook.upsert(
      ACCOUNT,
      meeting({ online: false, location: "Room A" })
    );

    expect(result.teamsUrl).toBeNull();
    const sent = requestOf(fetch, 0);
    expect(sent.body.location).toEqual({ displayName: "Room A" });
    expect(sent.body.isOnlineMeeting).toBeUndefined();
  });

  it("gives no Teams link when the account cannot make one", async () => {
    const { outlook } = outlookWith(json(201, { id: "AAMk-1" }));

    const result = await outlook.upsert(ACCOUNT, meeting());

    expect(result).toEqual({ outlookEventId: "AAMk-1", teamsUrl: null });
  });

  it.each([200, 204, 404, 410])(
    "treats a delete answered %i as done",
    async (status) => {
      const { outlook, fetch } = outlookWith(new Response(null, { status }));

      await outlook.remove(ACCOUNT, "AAMk-1");

      expect(requestOf(fetch, 0)).toMatchObject({
        method: "DELETE",
        url: `${EVENTS_URL}/AAMk-1`,
      });
    }
  );

  it.each([401, 403])(
    "reports Microsoft refusing access with %i",
    async (status) => {
      const { outlook } = outlookWith(json(status));

      await expect(outlook.upsert(ACCOUNT, meeting())).rejects.toBeInstanceOf(
        OutlookAccessError
      );
    }
  );

  it("reports a refused token refresh as lost access", async () => {
    const fetch = vi.fn<typeof globalThis.fetch>();
    const outlook = createOutlookCalendar({
      fetch,
      getAccessToken: () => Promise.reject(new Error("invalid_grant")),
    });

    await expect(outlook.remove(ACCOUNT, "AAMk-1")).rejects.toBeInstanceOf(
      OutlookAccessError
    );
    expect(fetch).not.toHaveBeenCalled();
  });

  it("treats throttling as an ordinary failure to retry", async () => {
    const { outlook } = outlookWith(json(429));

    const failure = await outlook
      .upsert(ACCOUNT, meeting())
      .catch((error: unknown) => error);

    expect(failure).toBeInstanceOf(Error);
    expect(failure).not.toBeInstanceOf(OutlookAccessError);
  });
});
