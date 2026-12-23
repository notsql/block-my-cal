import { z } from "zod";

import type { ClientConfig } from "../shared/access";
import type { VideoCallClient } from "./client";
import { postCall } from "./client";

const SPACES_URL = "https://meet.googleapis.com/v2/spaces";

const spaceSchema = z.object({ meetingUri: z.string() });

// Open to anyone with the link: the organiser who owns the call may not be on it, and then
// nobody could let the guest in.
export const createGoogleMeet = (config: ClientConfig): VideoCallClient => ({
  create: async (account) => {
    const space = await postCall(config, account, {
      url: SPACES_URL,
      body: { config: { accessType: "OPEN" } },
    });

    return spaceSchema.parse(space).meetingUri;
  },
});
