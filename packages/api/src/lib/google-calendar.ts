import { z } from "zod";

// Plain calls to Google Calendar's REST API: the googleapis SDK is built for Node, not Workers.
const EVENTS_URL =
  "https://www.googleapis.com/calendar/v3/calendars/primary/events";

// A linked Better Auth account; its owner is needed to refresh the token.
export interface CalendarAccount {
  id: string;
  userId: string;
}

// A meeting as it should look on the organiser's calendar.
export interface CalendarMeeting {
  attendees: string[];
  // Lets Google create the Meet link once, however often the request is retried.
  conferenceRequestId: string;
  description: string;
  endsAt: Date;
  eventId: string;
  location: string | null;
  online: boolean;
  startsAt: Date;
  summary: string;
  timeZone: string;
}

export interface CalendarClient {
  remove: (account: CalendarAccount, eventId: string) => Promise<void>;
  upsert: (
    account: CalendarAccount,
    meeting: CalendarMeeting
  ) => Promise<{ meetUrl: string | null }>;
}

// Google no longer accepts the account's access: it was revoked or has expired.
export class CalendarAccessError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(`[calendar] ${message}`, options);
    this.name = "CalendarAccessError";
  }
}

// Google takes an ID of 5 to 1024 base32hex characters. Hex digits are a subset, so the
// meeting ID in hex is an event ID that a retry can never duplicate.
export const calendarEventIdFor = (meetingId: string): string =>
  new TextEncoder().encode(meetingId).toHex();

const eventSchema = z.object({ hangoutLink: z.string().optional() });

const errorSchema = z.object({
  error: z.object({
    errors: z.array(z.object({ reason: z.string() })).optional(),
  }),
});

// A 403 is also how Google refuses a request over its rate limits, which is worth a retry.
const RETRYABLE_REASONS = new Set([
  "rateLimitExceeded",
  "userRateLimitExceeded",
  "quotaExceeded",
]);

const isAccessRefused = async (response: Response): Promise<boolean> => {
  if (response.status === 401) {
    return true;
  }

  if (response.status !== 403) {
    return false;
  }

  const body = errorSchema.safeParse(await response.json().catch(() => null));
  const reasons = body.data?.error.errors?.map(({ reason }) => reason) ?? [];

  return !reasons.some((reason) => RETRYABLE_REASONS.has(reason));
};

const meetRequest = (meeting: CalendarMeeting) => ({
  conferenceData: {
    createRequest: {
      requestId: meeting.conferenceRequestId,
      conferenceSolutionKey: { type: "hangoutsMeet" },
    },
  },
});

const eventBody = (meeting: CalendarMeeting) => ({
  summary: meeting.summary,
  description: meeting.description,
  // Sent even when empty, so a place the meeting no longer has is cleared.
  location: meeting.location ?? "",
  status: "confirmed",
  start: {
    dateTime: meeting.startsAt.toISOString(),
    timeZone: meeting.timeZone,
  },
  end: { dateTime: meeting.endsAt.toISOString(), timeZone: meeting.timeZone },
  attendees: meeting.attendees.map((email) => ({ email })),
});

export const createGoogleCalendar = (config: {
  fetch?: typeof globalThis.fetch;
  getAccessToken: (account: CalendarAccount) => Promise<string>;
}): CalendarClient => {
  const fetch = config.fetch ?? globalThis.fetch;

  const tokenFor = async (account: CalendarAccount): Promise<string> => {
    try {
      return await config.getAccessToken(account);
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      throw new CalendarAccessError(`Could not refresh access: ${reason}`, {
        cause: error,
      });
    }
  };

  // Every change is sent to the attendees, so they hear of it from Google.
  const call = async (
    token: string,
    request: { body?: object; method: string; path: string }
  ): Promise<Response> => {
    const url = new URL(`${EVENTS_URL}${request.path}`);
    url.searchParams.set("sendUpdates", "all");
    url.searchParams.set("conferenceDataVersion", "1");

    const response = await fetch(url.toString(), {
      method: request.method,
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: request.body ? JSON.stringify(request.body) : undefined,
    });

    if (await isAccessRefused(response.clone())) {
      throw new CalendarAccessError(
        `Google refused access with ${response.status}`
      );
    }

    return response;
  };

  const meetUrlOf = async (response: Response): Promise<string | null> => {
    if (!response.ok) {
      throw new Error(`[calendar] Google answered ${response.status}`);
    }

    return eventSchema.parse(await response.json()).hangoutLink ?? null;
  };

  // Patching keeps the Meet link of an event that has one; a 404 means it is not there yet.
  const upsert: CalendarClient["upsert"] = async (account, meeting) => {
    const token = await tokenFor(account);
    const path = `/${meeting.eventId}`;
    const patched = await call(token, {
      method: "PATCH",
      path,
      body: eventBody(meeting),
    });

    if (patched.status === 404) {
      const created = await call(token, {
        method: "POST",
        path: "",
        body: {
          id: meeting.eventId,
          ...eventBody(meeting),
          ...(meeting.online ? meetRequest(meeting) : {}),
        },
      });

      return { meetUrl: await meetUrlOf(created) };
    }

    const meetUrl = await meetUrlOf(patched);

    if (meetUrl !== null || !meeting.online) {
      return { meetUrl };
    }

    const withMeet = await call(token, {
      method: "PATCH",
      path,
      body: meetRequest(meeting),
    });

    return { meetUrl: await meetUrlOf(withMeet) };
  };

  // An event already gone is as good as deleted.
  const remove: CalendarClient["remove"] = async (account, eventId) => {
    const token = await tokenFor(account);
    const response = await call(token, {
      method: "DELETE",
      path: `/${eventId}`,
    });

    if (response.ok || response.status === 404 || response.status === 410) {
      return;
    }

    throw new Error(`[calendar] Google answered ${response.status}`);
  };

  return { upsert, remove };
};
