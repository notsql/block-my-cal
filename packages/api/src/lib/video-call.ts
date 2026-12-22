import type { CalendarAccount } from "./google-calendar";

// What Google Meet and Microsoft Teams have in common: a call made on its own, on no calendar.

export interface VideoCall {
  endsAt: Date;
  startsAt: Date;
  subject: string;
}

export interface VideoCallClient {
  // Gives the link everyone joins by.
  create: (account: CalendarAccount, call: VideoCall) => Promise<string>;
}

export interface VideoCallConfig {
  fetch?: typeof globalThis.fetch;
  getAccessToken: (account: CalendarAccount) => Promise<string>;
}

// The service no longer accepts the account's access: it was revoked, expired or never allowed.
export class VideoAccessError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(`[video] ${message}`, options);
    this.name = "VideoAccessError";
  }
}

// Both throttle with 429, so a 403 is always a refusal.
export const postCall = async (
  config: VideoCallConfig,
  account: CalendarAccount,
  request: { body: object; url: string }
): Promise<unknown> => {
  const fetch = config.fetch ?? globalThis.fetch;
  const token = await config
    .getAccessToken(account)
    .catch((error: unknown): never => {
      const reason = error instanceof Error ? error.message : String(error);
      throw new VideoAccessError(`Could not refresh access: ${reason}`, {
        cause: error,
      });
    });
  const response = await fetch(request.url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(request.body),
  });
  const { host } = new URL(request.url);

  if (response.status === 401 || response.status === 403) {
    throw new VideoAccessError(
      `${host} refused access with ${response.status}`
    );
  }

  if (!response.ok) {
    throw new Error(`[video] ${host} answered ${response.status}`);
  }

  return await response.json();
};
