import { describe, expect, it, vi } from "vitest";

import type { CalendarMeeting } from "../../../src/connectors/google-calendar/client";
import {
  CalendarAccessError,
  calendarEventIdFor,
  createGoogleCalendar,
} from "../../../src/connectors/google-calendar/client";

// Google accepts the base32hex alphabet, lowercase, 5 to 1024 characters.
const GOOGLE_EVENT_ID = /^[a-v0-9]{5,1024}$/u;
const ACCOUNT = { id: "acc_01", userId: "usr_01" };
const EVENTS_URL =
  "https://www.googleapis.com/calendar/v3/calendars/primary/events";

const meeting = (values: Partial<CalendarMeeting> = {}): CalendarMeeting => ({
  eventId: "abc123",
  conferenceRequestId: "mtg_01",
  summary: "Committee interviews: Gina",
  description: "Arranged with notcal.",
  startsAt: new Date("2027-01-11T01:00:00Z"),
  endsAt: new Date("2027-01-11T01:30:00Z"),
  timeZone: "Asia/Singapore",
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

const calendarWith = (...responses: Response[]) => {
  const fetch = vi.fn<typeof globalThis.fetch>();

  for (const response of responses) {
    fetch.mockResolvedValueOnce(response);
  }

  const getAccessToken = vi.fn(() => Promise.resolve("token-1"));
  const calendar = createGoogleCalendar({ fetch, getAccessToken });

  return { calendar, fetch, getAccessToken };
};

const requestOf = (fetch: ReturnType<typeof vi.fn>, call: number) => {
  const [url, init] = fetch.mock.calls[call] as [string, RequestInit];

  return {
    url: new URL(url),
    method: init.method,
    headers: new Headers(init.headers),
    body: init.body ? JSON.parse(String(init.body)) : undefined,
  };
};

describe("calendarEventIdFor", () => {
  it("uses only the characters Google allows in an event ID, the same each time", () => {
    const id = calendarEventIdFor("mtg_01JH00000000000000000000AB");

    expect(id).toMatch(GOOGLE_EVENT_ID);
    expect(calendarEventIdFor("mtg_01JH00000000000000000000AB")).toBe(id);
    expect(calendarEventIdFor("mtg_01JH00000000000000000000AC")).not.toBe(id);
  });
});

describe("createGoogleCalendar", () => {
  it("updates the event in place, telling everyone on it", async () => {
    const { calendar, fetch, getAccessToken } = calendarWith(
      json(200, { hangoutLink: "https://meet.google.com/abc-defg-hij" })
    );

    const result = await calendar.upsert(ACCOUNT, meeting());

    expect(result).toEqual({ meetUrl: "https://meet.google.com/abc-defg-hij" });
    expect(getAccessToken).toHaveBeenCalledWith(ACCOUNT);
    const sent = requestOf(fetch, 0);
    expect(sent.method).toBe("PATCH");
    expect(sent.url.origin + sent.url.pathname).toBe(`${EVENTS_URL}/abc123`);
    expect(sent.url.searchParams.get("sendUpdates")).toBe("all");
    expect(sent.url.searchParams.get("conferenceDataVersion")).toBe("1");
    expect(sent.headers.get("Authorization")).toBe("Bearer token-1");
    expect(sent.body).toMatchObject({
      summary: "Committee interviews: Gina",
      status: "confirmed",
      start: {
        dateTime: "2027-01-11T01:00:00.000Z",
        timeZone: "Asia/Singapore",
      },
      end: { dateTime: "2027-01-11T01:30:00.000Z", timeZone: "Asia/Singapore" },
      attendees: [
        { email: "alice@example.com" },
        { email: "gina@example.com" },
      ],
    });
  });

  it("creates the event with a Meet link when Google has none yet", async () => {
    const { calendar, fetch } = calendarWith(
      json(404),
      json(200, { hangoutLink: "https://meet.google.com/abc-defg-hij" })
    );

    const result = await calendar.upsert(ACCOUNT, meeting());

    expect(result.meetUrl).toBe("https://meet.google.com/abc-defg-hij");
    const created = requestOf(fetch, 1);
    expect(created.method).toBe("POST");
    expect(created.url.origin + created.url.pathname).toBe(EVENTS_URL);
    expect(created.body).toMatchObject({
      id: "abc123",
      conferenceData: {
        createRequest: {
          requestId: "mtg_01",
          conferenceSolutionKey: { type: "hangoutsMeet" },
        },
      },
    });
  });

  it("puts an in-person meeting in its room, without a Meet link", async () => {
    const { calendar, fetch } = calendarWith(json(404), json(200, {}));

    const result = await calendar.upsert(
      ACCOUNT,
      meeting({ online: false, location: "Room A" })
    );

    expect(result.meetUrl).toBeNull();
    const created = requestOf(fetch, 1);
    expect(created.body.location).toBe("Room A");
    expect(created.body.conferenceData).toBeUndefined();
  });

  it("clears a place the meeting no longer has", async () => {
    const { calendar, fetch } = calendarWith(json(200, {}));

    await calendar.upsert(ACCOUNT, meeting({ online: false }));

    expect(requestOf(fetch, 0).body.location).toBe("");
  });

  it("adds a Meet link to an online event that has none", async () => {
    const { calendar, fetch } = calendarWith(
      json(200, {}),
      json(200, { hangoutLink: "https://meet.google.com/abc-defg-hij" })
    );

    const result = await calendar.upsert(ACCOUNT, meeting());

    expect(result.meetUrl).toBe("https://meet.google.com/abc-defg-hij");
    const added = requestOf(fetch, 1);
    expect(added.method).toBe("PATCH");
    expect(added.body).toEqual({
      conferenceData: {
        createRequest: {
          requestId: "mtg_01",
          conferenceSolutionKey: { type: "hangoutsMeet" },
        },
      },
    });
  });

  it.each([200, 204, 404, 410])(
    "treats a delete answered %i as done",
    async (status) => {
      const { calendar, fetch } = calendarWith(new Response(null, { status }));

      await calendar.remove(ACCOUNT, "abc123");

      const sent = requestOf(fetch, 0);
      expect(sent.method).toBe("DELETE");
      expect(sent.url.searchParams.get("sendUpdates")).toBe("all");
    }
  );

  it.each([
    ["401", json(401)],
    [
      "a 403 for missing access",
      json(403, { error: { errors: [{ reason: "insufficientPermissions" }] } }),
    ],
  ])("reports Google refusing access with %s", async (_case, response) => {
    const { calendar } = calendarWith(response);

    await expect(calendar.upsert(ACCOUNT, meeting())).rejects.toBeInstanceOf(
      CalendarAccessError
    );
  });

  it("reports a refused token refresh as lost access", async () => {
    const fetch = vi.fn<typeof globalThis.fetch>();
    const calendar = createGoogleCalendar({
      fetch,
      getAccessToken: () => Promise.reject(new Error("invalid_grant")),
    });

    await expect(calendar.remove(ACCOUNT, "abc123")).rejects.toBeInstanceOf(
      CalendarAccessError
    );
    expect(fetch).not.toHaveBeenCalled();
  });

  it("treats a rate limit as an ordinary failure to retry", async () => {
    const { calendar } = calendarWith(
      json(403, { error: { errors: [{ reason: "rateLimitExceeded" }] } })
    );

    const failure = await calendar
      .upsert(ACCOUNT, meeting())
      .catch((error: unknown) => error);

    expect(failure).toBeInstanceOf(Error);
    expect(failure).not.toBeInstanceOf(CalendarAccessError);
  });
});
