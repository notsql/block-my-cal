import { z } from "zod";

import type { CalendarAccount } from "./google-calendar";

// Plain calls to Microsoft Graph, as with Google: its SDK would add little for three requests.
const EVENTS_URL = "https://graph.microsoft.com/v1.0/me/events";

// A meeting as it should look on the organiser's Outlook calendar.
export interface OutlookMeeting {
  attendees: string[];
  description: string;
  endsAt: Date;
  location: string | null;
  online: boolean;
  // The event Outlook made for this meeting before, or null to make one. Outlook picks the ID.
  outlookEventId: string | null;
  startsAt: Date;
  summary: string;
  // Lets Outlook make the event once, however often the create is retried.
  transactionId: string;
}

export interface OutlookClient {
  remove: (account: CalendarAccount, outlookEventId: string) => Promise<void>;
  upsert: (
    account: CalendarAccount,
    meeting: OutlookMeeting
  ) => Promise<{ outlookEventId: string; teamsUrl: string | null }>;
}

// Microsoft no longer accepts the account's access: it was revoked or has expired.
export class OutlookAccessError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(`[outlook] ${message}`, options);
    this.name = "OutlookAccessError";
  }
}

const eventSchema = z.object({
  id: z.string(),
  onlineMeeting: z.object({ joinUrl: z.string().nullish() }).nullish(),
});

// Graph reads a time without an offset in the zone named beside it.
const utcTime = (at: Date) => ({
  dateTime: at.toISOString().slice(0, -1),
  timeZone: "UTC",
});

// Teams only: a personal account, which cannot make one, gets the event without a link.
const eventBody = (meeting: OutlookMeeting) => ({
  subject: meeting.summary,
  body: { contentType: "text", content: meeting.description },
  start: utcTime(meeting.startsAt),
  end: utcTime(meeting.endsAt),
  ...(meeting.location === null
    ? {}
    : { location: { displayName: meeting.location } }),
  attendees: meeting.attendees.map((address) => ({
    emailAddress: { address },
    type: "required",
  })),
  ...(meeting.online
    ? { isOnlineMeeting: true, onlineMeetingProvider: "teamsForBusiness" }
    : {}),
});

export const createOutlookCalendar = (config: {
  fetch?: typeof globalThis.fetch;
  getAccessToken: (account: CalendarAccount) => Promise<string>;
}): OutlookClient => {
  const fetch = config.fetch ?? globalThis.fetch;

  const tokenFor = async (account: CalendarAccount): Promise<string> => {
    try {
      return await config.getAccessToken(account);
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      throw new OutlookAccessError(`Could not refresh access: ${reason}`, {
        cause: error,
      });
    }
  };

  // Graph throttles with 429, so a 403 is always a refusal. Outlook itself tells the
  // attendees of every change.
  const call = async (
    token: string,
    request: { body?: object; method: string; path: string }
  ): Promise<Response> => {
    const response = await fetch(`${EVENTS_URL}${request.path}`, {
      method: request.method,
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: request.body ? JSON.stringify(request.body) : undefined,
    });

    if (response.status === 401 || response.status === 403) {
      throw new OutlookAccessError(
        `Microsoft refused access with ${response.status}`
      );
    }

    return response;
  };

  const eventOf = async (
    response: Response
  ): Promise<{ outlookEventId: string; teamsUrl: string | null }> => {
    if (!response.ok) {
      throw new Error(`[outlook] Microsoft answered ${response.status}`);
    }

    const found = eventSchema.parse(await response.json());

    return {
      outlookEventId: found.id,
      teamsUrl: found.onlineMeeting?.joinUrl ?? null,
    };
  };

  const create = async (token: string, meeting: OutlookMeeting) =>
    await eventOf(
      await call(token, {
        method: "POST",
        path: "",
        body: { ...eventBody(meeting), transactionId: meeting.transactionId },
      })
    );

  // A 404 means someone deleted it from the calendar, so it is made again.
  const upsert: OutlookClient["upsert"] = async (account, meeting) => {
    const token = await tokenFor(account);

    if (meeting.outlookEventId === null) {
      return await create(token, meeting);
    }

    const patched = await call(token, {
      method: "PATCH",
      path: `/${meeting.outlookEventId}`,
      body: eventBody(meeting),
    });

    if (patched.status === 404) {
      return await create(token, meeting);
    }

    return await eventOf(patched);
  };

  // An event already gone is as good as deleted. Deleting it tells the attendees.
  const remove: OutlookClient["remove"] = async (account, outlookEventId) => {
    const token = await tokenFor(account);
    const response = await call(token, {
      method: "DELETE",
      path: `/${outlookEventId}`,
    });

    if (response.ok || response.status === 404 || response.status === 410) {
      return;
    }

    throw new Error(`[outlook] Microsoft answered ${response.status}`);
  };

  return { upsert, remove };
};
