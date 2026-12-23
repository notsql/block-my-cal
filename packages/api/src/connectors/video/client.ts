import type { ClientConfig, LinkedAccount } from "../shared/access";
import { AccessError, accessTokenFor } from "../shared/access";

// What Google Meet and Microsoft Teams have in common: a call made on its own, on no calendar.

export interface VideoCall {
  endsAt: Date;
  startsAt: Date;
  subject: string;
}

export interface VideoCallClient {
  // Gives the link everyone joins by.
  create: (account: LinkedAccount, call: VideoCall) => Promise<string>;
}

// The service no longer accepts the account's access: it was revoked, expired or never allowed.
export class VideoAccessError extends AccessError {
  constructor(message: string, options?: ErrorOptions) {
    super(`[video] ${message}`, options);
    this.name = "VideoAccessError";
  }
}

// Both throttle with 429, so a 403 is always a refusal.
export const postCall = async (
  config: ClientConfig,
  account: LinkedAccount,
  request: { body: object; url: string }
): Promise<unknown> => {
  const fetch = config.fetch ?? globalThis.fetch;
  const token = await accessTokenFor(config, account, VideoAccessError);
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
