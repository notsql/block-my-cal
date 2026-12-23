import { z } from "zod";

import type { ClientConfig } from "../shared/access";
import type { VideoCallClient } from "./client";
import { postCall } from "./client";

const MEETINGS_URL = "https://graph.microsoft.com/v1.0/me/onlineMeetings";

const meetingSchema = z.object({ joinWebUrl: z.string() });

// Past the lobby for everyone: the organiser who owns the call may not be on it, and then
// nobody could let the guest in.
export const createMicrosoftTeams = (
  config: ClientConfig
): VideoCallClient => ({
  create: async (account, call) => {
    const meeting = await postCall(config, account, {
      url: MEETINGS_URL,
      body: {
        subject: call.subject,
        startDateTime: call.startsAt.toISOString(),
        endDateTime: call.endsAt.toISOString(),
        lobbyBypassSettings: { scope: "everyone" },
      },
    });

    return meetingSchema.parse(meeting).joinWebUrl;
  },
});
